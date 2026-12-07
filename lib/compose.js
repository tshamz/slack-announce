import { buildPayload, fieldError } from './payload.js';

export const TYPES = {
  release: { label: 'Release', color: '#2eb67d', emoji: ':rocket:' },
  incident: { label: 'Incident', color: '#e01e5a', emoji: ':rotating_light:' },
  headsup: { label: 'Heads-up', color: '#f2c744', emoji: ':loudspeaker:' },
  custom: { label: 'Custom', color: null, emoji: '' },
};
export const DEFAULT_TYPE = 'headsup';

const mrkdwn = (text) => ({ type: 'section', text: { type: 'mrkdwn', text } });

// Builds the chat.postMessage payload from the flattened modal values.
// A filled `json` field replaces the form entirely.
export function composePayload(values, userId) {
  const { type, color, title, body, image_url, button_text, button_url, json } = values;
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw fieldError('color', 'Use a hex color like #f2c744');
  if (json.trim()) return buildPayload(json, color);
  if (!title.trim()) throw fieldError('title', 'Add a title, or paste JSON under Advanced');
  if (!body.trim()) throw fieldError('body', 'Add a body, or paste JSON under Advanced');
  if (button_text && !button_url) throw fieldError('button_url', 'Add the button URL too');
  if (button_url && !button_text) throw fieldError('button_text', 'Add a button label too');

  const emoji = TYPES[type]?.emoji;
  const blocks = [mrkdwn(`*${emoji ? `${emoji} ` : ''}${title}*`), mrkdwn(body)];
  if (image_url) blocks.push({ type: 'image', image_url, alt_text: title });
  if (button_url) {
    blocks.push({
      type: 'actions',
      elements: [{ type: 'button', action_id: 'link', text: { type: 'plain_text', text: button_text }, url: button_url }],
    });
  }
  blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: `posted by <@${userId}>` }] });

  return { attachments: [{ color, fallback: title, blocks }] };
}
