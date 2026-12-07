import bolt from '@slack/bolt';
import { composePayload } from './lib/compose.js';
import { announceView, readValues, emptyValues, withType, blockId } from './lib/view.js';
import { savePreview, takePreview } from './lib/previews.js';
import { slackErrorMessage } from './lib/errors.js';

const { SLACK_BOT_TOKEN, SLACK_APP_TOKEN } = process.env;
if (!SLACK_BOT_TOKEN || !SLACK_APP_TOKEN) {
  console.error('Set SLACK_BOT_TOKEN (xoxb-) and SLACK_APP_TOKEN (xapp-). See .env.example.');
  process.exit(1);
}

// No retries and a short timeout: the view ack must land within 3 s, and the
// WebClient default (10 retries over ~30 min) would hang the modal and double-post.
const app = new bolt.App({
  token: SLACK_BOT_TOKEN,
  appToken: SLACK_APP_TOKEN,
  socketMode: true,
  clientOptions: { timeout: 2500, retryConfig: { retries: 0 } },
});

const EXPIRED = 'Preview expired, run /announce again.';

app.command('/announce', async ({ ack, body, client }) => {
  await ack();
  await client.views.open({ trigger_id: body.trigger_id, view: announceView(body.channel_id, emptyValues()) });
});

// Type changed: rebuild the modal with the preset's color, keeping everything typed so far.
app.action('type_input', async ({ ack, body, action, client }) => {
  await ack();
  const values = withType(readValues(body.view.state.values), action.selected_option.value);
  await client.views.update({ view_id: body.view.id, hash: body.view.hash, view: announceView(body.view.private_metadata, values) });
});

app.view('announce', async ({ ack, view, body, client }) => {
  const channel = view.private_metadata;
  const userId = body.user.id;
  const values = readValues(view.state.values);

  let payload;
  try {
    payload = composePayload(values, userId);
  } catch (err) {
    return ack({ response_action: 'errors', errors: { [blockId(err.field, values)]: err.message } });
  }

  const id = savePreview({ channel, userId, payload, values });
  // Post before acking so a Slack rejection lands in the modal (Slack allows 3 s).
  try {
    await client.chat.postEphemeral({
      channel,
      user: userId,
      text: 'Preview',
      blocks: [
        { type: 'context', elements: [{ type: 'mrkdwn', text: 'Preview, only you can see this. *Send* posts it to the channel.' }] },
        {
          type: 'actions',
          elements: [
            { type: 'button', action_id: 'preview_send', style: 'primary', text: { type: 'plain_text', text: 'Send' }, value: id },
            { type: 'button', action_id: 'preview_edit', text: { type: 'plain_text', text: 'Edit' }, value: id },
            { type: 'button', action_id: 'preview_cancel', text: { type: 'plain_text', text: 'Cancel' }, value: id },
          ],
        },
      ],
      attachments: payload.attachments,
    });
  } catch (err) {
    takePreview(id);
    return ack({ response_action: 'errors', errors: { json: slackErrorMessage(err) } });
  }
  await ack();
});

app.action('preview_send', async ({ ack, action, client, respond }) => {
  await ack();
  const entry = takePreview(action.value);
  if (!entry) return respond({ text: EXPIRED, replace_original: true });
  try {
    await client.chat.postMessage({ channel: entry.channel, ...entry.payload });
  } catch (err) {
    return respond({ text: slackErrorMessage(err), replace_original: true });
  }
  await respond({ delete_original: true });
});

app.action('preview_edit', async ({ ack, action, body, client, respond }) => {
  await ack();
  const entry = takePreview(action.value);
  if (!entry) return respond({ text: EXPIRED, replace_original: true });
  try {
    await client.views.open({ trigger_id: body.trigger_id, view: announceView(entry.channel, entry.values) });
  } catch (err) {
    return respond({ text: slackErrorMessage(err), replace_original: true });
  }
  await respond({ delete_original: true });
});

app.action('preview_cancel', async ({ ack, action, respond }) => {
  await ack();
  takePreview(action.value);
  await respond({ delete_original: true });
});

// Link buttons open client-side, but Slack still sends the click and shows a warning if it is not acked.
app.action('link', ({ ack }) => ack());

await app.start();
console.log('⚡ /announce running');
