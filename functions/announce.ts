import { DefineFunction, Schema, SlackFunction } from "deno-slack-sdk/mod.ts";
import { composeBlocks } from "../lib/compose.js";
import { announceView, emptyValues, readValues, withType } from "../lib/view.js";
import { slackErrorMessage } from "../lib/errors.js";
import { PreviewsDatastore } from "../datastores/previews.ts";

export const AnnounceFunction = DefineFunction({
  callback_id: "announce",
  title: "Announce",
  description: "Compose an announcement, preview it in the channel, then post it",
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

// Ephemeral messages can only be changed through their response_url.
const respond = (url: string, payload: Record<string, unknown>) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });

export default SlackFunction(AnnounceFunction, async ({ inputs, client }) => {
  const open = await client.views.open({
    interactivity_pointer: inputs.interactivity.interactivity_pointer,
    view: announceView(inputs.channel, emptyValues()),
  });
  if (!open.ok) return { error: `Could not open the modal: ${open.error}` };
  return { completed: false }; // the handlers below finish the run
})
  // Type changed: rebuild the modal with that type's fields, keeping everything typed so far.
  .addBlockActionsHandler("type_input", async ({ action, body, client }) => {
    const values = withType(readValues(body.view.state.values), action.selected_option.value);
    await client.views.update({
      view_id: body.view.id,
      hash: body.view.hash,
      view: announceView(body.view.private_metadata, values),
    });
  })
  .addViewSubmissionHandler("announce", async ({ view, client, inputs }) => {
    const channel = view.private_metadata;
    const values = readValues(view.state.values);
    let blocks;
    try {
      blocks = composeBlocks(values, inputs.user);
    } catch (err) {
      const e = err as Error & { field: string };
      return { response_action: "errors", errors: { [e.field]: e.message } };
    }

    const id = crypto.randomUUID();
    const put = await client.apps.datastore.put<typeof PreviewsDatastore.definition>({
      datastore: PreviewsDatastore.name,
      item: { id, channel, user: inputs.user, values: JSON.stringify(values) },
    });
    if (!put.ok) return { response_action: "errors", errors: { title: `Could not save the preview: ${put.error}` } };

    const preview = await client.chat.postEphemeral({
      channel,
      user: inputs.user,
      text: "Announcement preview",
      blocks: [
        ...blocks,
        { type: "divider" },
        { type: "context", elements: [{ type: "mrkdwn", text: "Preview, only you can see this." }] },
        {
          type: "actions",
          elements: [
            button("preview_post", "Post", id, "primary"),
            button("preview_edit", "Edit", id),
            button("preview_cancel", "Cancel", id, "danger"),
          ],
        },
      ],
    });
    if (!preview.ok) return { response_action: "errors", errors: { title: slackErrorMessage(preview) } };
  })
  .addBlockActionsHandler("preview_post", async ({ action, body, client, inputs }) => {
    const got = await client.apps.datastore.get<typeof PreviewsDatastore.definition>({
      datastore: PreviewsDatastore.name,
      id: action.value,
    });
    if (!got.ok || !got.item?.values) {
      await respond(body.response_url, { text: EXPIRED, replace_original: true });
      return;
    }
    const post = await client.chat.postMessage({
      channel: got.item.channel,
      text: "Announcement",
      blocks: composeBlocks(JSON.parse(got.item.values), inputs.user),
    });
    if (!post.ok) {
      await respond(body.response_url, { text: slackErrorMessage(post), replace_original: true });
      return;
    }
    await respond(body.response_url, { delete_original: true });
    await client.apps.datastore.delete({ datastore: PreviewsDatastore.name, id: action.value });
    await client.functions.completeSuccess({ function_execution_id: body.function_data.execution_id, outputs: {} });
  })
  .addBlockActionsHandler("preview_edit", async ({ action, body, client }) => {
    const got = await client.apps.datastore.get<typeof PreviewsDatastore.definition>({
      datastore: PreviewsDatastore.name,
      id: action.value,
    });
    if (!got.ok || !got.item?.values) {
      await respond(body.response_url, { text: EXPIRED, replace_original: true });
      return;
    }
    const open = await client.views.open({
      interactivity_pointer: body.interactivity.interactivity_pointer,
      view: announceView(got.item.channel, JSON.parse(got.item.values)),
    });
    if (!open.ok) {
      await respond(body.response_url, { text: slackErrorMessage(open), replace_original: true });
      return;
    }
    await respond(body.response_url, { delete_original: true });
    await client.apps.datastore.delete({ datastore: PreviewsDatastore.name, id: action.value });
  })
  .addBlockActionsHandler("preview_cancel", async ({ action, body, client }) => {
    await respond(body.response_url, { delete_original: true });
    await client.apps.datastore.delete({ datastore: PreviewsDatastore.name, id: action.value });
    await client.functions.completeSuccess({ function_execution_id: body.function_data.execution_id, outputs: {} });
  })
  // Link buttons open client-side, but Slack still sends the click and shows a warning if it is not acked.
  .addBlockActionsHandler("link", () => {});
