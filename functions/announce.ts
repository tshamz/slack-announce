import { DefineFunction, Schema, SlackFunction } from "deno-slack-sdk/mod.ts";
import { composePayload } from "../lib/compose.js";
import { announceView, blockId, emptyValues, readValues, withType } from "../lib/view.js";
import { slackErrorMessage } from "../lib/errors.js";
import { PreviewsDatastore } from "../datastores/previews.ts";

export const AnnounceFunction = DefineFunction({
  callback_id: "announce",
  title: "Announce",
  description: "Compose an announcement, preview it in a DM, then post it to the channel",
  source_file: "functions/announce.ts",
  input_parameters: {
    properties: {
      interactivity: { type: Schema.slack.types.interactivity },
      channel: { type: Schema.slack.types.channel_id },
      user: { type: Schema.slack.types.user_id },
    },
    required: ["interactivity", "channel", "user"],
  },
  output_parameters: { properties: {}, required: [] },
});

const EXPIRED = "Preview expired, run Announce again.";
const button = (action_id: string, text: string, value: string, style?: string) => ({
  type: "button",
  action_id,
  text: { type: "plain_text", text },
  value,
  ...(style ? { style } : {}),
});

export default SlackFunction(AnnounceFunction, async ({ inputs, client }) => {
  const open = await client.views.open({
    interactivity_pointer: inputs.interactivity.interactivity_pointer,
    view: announceView(inputs.channel, emptyValues()),
  });
  if (!open.ok) return { error: `Could not open the modal: ${open.error}` };
  return { completed: false }; // the handlers below finish the run
})
  // Type changed: rebuild the modal with the preset's color, keeping everything typed so far.
  .addBlockActionsHandler("type_input", async ({ action, body, client }) => {
    const values = withType(readValues(body.view.state.values), action.selected_option.value);
    await client.views.update({
      view_id: body.view.id,
      hash: body.view.hash,
      view: announceView(body.view.private_metadata, values),
    });
  })
  .addViewSubmissionHandler("announce", async ({ view, body, client, inputs }) => {
    const channel = view.private_metadata;
    const values = readValues(view.state.values);
    let payload;
    try {
      payload = composePayload(values, inputs.user);
    } catch (err) {
      const e = err as Error & { field: string };
      return { response_action: "errors", errors: { [blockId(e.field, values)]: e.message } };
    }

    const id = crypto.randomUUID();
    const put = await client.apps.datastore.put<typeof PreviewsDatastore.definition>({
      datastore: PreviewsDatastore.name,
      item: { id, channel, user: inputs.user, payload: JSON.stringify(payload), values: JSON.stringify(values) },
    });
    if (!put.ok) return { response_action: "errors", errors: { title: `Could not save the preview: ${put.error}` } };

    const dm = await client.chat.postMessage({
      channel: inputs.user,
      text: "Preview",
      blocks: [
        {
          type: "context",
          elements: [{ type: "mrkdwn", text: `Preview for <#${channel}>. *Send* posts it there.` }],
        },
        {
          type: "actions",
          elements: [
            button("preview_send", "Send", id, "primary"),
            button("preview_edit", "Edit", id),
            button("preview_cancel", "Cancel", id),
          ],
        },
      ],
      ...payload,
    });
    if (!dm.ok) {
      const field = values.json.trim() ? "json" : "title";
      return { response_action: "errors", errors: { [field]: slackErrorMessage(dm) } };
    }
  })
  .addBlockActionsHandler("preview_send", async ({ action, body, client }) => {
    const dm = { channel: body.container.channel_id, ts: body.message?.ts };
    const got = await client.apps.datastore.get<typeof PreviewsDatastore.definition>({
      datastore: PreviewsDatastore.name,
      id: action.value,
    });
    if (!got.ok || !got.item?.payload) {
      await client.chat.update({ ...dm, text: EXPIRED, blocks: [], attachments: [] });
      return;
    }
    const post = await client.chat.postMessage({ channel: got.item.channel, ...JSON.parse(got.item.payload) });
    if (!post.ok) {
      await client.chat.update({ ...dm, text: slackErrorMessage(post), blocks: [], attachments: [] });
      return;
    }
    await client.apps.datastore.delete({ datastore: PreviewsDatastore.name, id: action.value });
    await client.chat.update({ ...dm, text: `Sent to <#${got.item.channel}>.`, blocks: [], attachments: [] });
    await client.functions.completeSuccess({ function_execution_id: body.function_data.execution_id, outputs: {} });
  })
  .addBlockActionsHandler("preview_edit", async ({ action, body, client }) => {
    const dm = { channel: body.container.channel_id, ts: body.message?.ts };
    const got = await client.apps.datastore.get<typeof PreviewsDatastore.definition>({
      datastore: PreviewsDatastore.name,
      id: action.value,
    });
    if (!got.ok || !got.item?.values) {
      await client.chat.update({ ...dm, text: EXPIRED, blocks: [], attachments: [] });
      return;
    }
    const open = await client.views.open({
      interactivity_pointer: body.interactivity.interactivity_pointer,
      view: announceView(got.item.channel, JSON.parse(got.item.values)),
    });
    if (!open.ok) {
      await client.chat.update({ ...dm, text: slackErrorMessage(open), blocks: [], attachments: [] });
      return;
    }
    await client.apps.datastore.delete({ datastore: PreviewsDatastore.name, id: action.value });
    await client.chat.delete(dm);
  })
  .addBlockActionsHandler("preview_cancel", async ({ action, body, client }) => {
    await client.apps.datastore.delete({ datastore: PreviewsDatastore.name, id: action.value });
    await client.chat.delete({ channel: body.container.channel_id, ts: body.message?.ts });
    await client.functions.completeSuccess({ function_execution_id: body.function_data.execution_id, outputs: {} });
  })
  // Link buttons open client-side, but Slack still sends the click and shows a warning if it is not acked.
  .addBlockActionsHandler("link", () => {});
