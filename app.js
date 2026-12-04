import bolt from '@slack/bolt';
import { buildPayload, DEFAULT_COLOR } from './lib/payload.js';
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

app.command('/announce', async ({ ack, body, client }) => {
  await ack();
  await client.views.open({
    trigger_id: body.trigger_id,
    view: {
      type: 'modal',
      callback_id: 'announce',
      private_metadata: body.channel_id,
      title: { type: 'plain_text', text: 'Announce' },
      submit: { type: 'plain_text', text: 'Post' },
      close: { type: 'plain_text', text: 'Cancel' },
      blocks: [
        {
          type: 'input',
          block_id: 'color',
          label: { type: 'plain_text', text: 'Sidebar color (#rrggbb)' },
          element: { type: 'plain_text_input', action_id: 'color_input', initial_value: DEFAULT_COLOR },
        },
        {
          type: 'input',
          block_id: 'json',
          label: { type: 'plain_text', text: 'Block Kit JSON' },
          hint: {
            type: 'plain_text',
            text: 'Paste from Block Kit Builder: a blocks array, {"blocks": [...]} or {"attachments": [...]}',
          },
          element: { type: 'plain_text_input', action_id: 'json_input', multiline: true },
        },
      ],
    },
  });
});

app.view('announce', async ({ ack, view, client }) => {
  const values = view.state.values;
  const color = values.color.color_input.value ?? '';
  const json = values.json.json_input.value ?? '';

  let payload;
  try {
    payload = buildPayload(json, color);
  } catch (err) {
    return ack({ response_action: 'errors', errors: { [err.field]: err.message } });
  }

  // Post before acking so a Slack rejection lands in the modal (Slack allows 3 s).
  try {
    await client.chat.postMessage({ channel: view.private_metadata, ...payload });
  } catch (err) {
    return ack({ response_action: 'errors', errors: { json: slackErrorMessage(err) } });
  }
  await ack();
});

await app.start();
console.log('⚡ /announce running');
