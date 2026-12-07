export const TYPES = {
  release: { label: 'Release', fields: ['title', 'subtitle', 'body', 'image_url', 'button_text', 'button_url'] },
  incident: { label: 'Incident', fields: ['status', 'title', 'subtitle', 'body', 'button_text', 'button_url'] },
  headsup: { label: 'Heads-up', fields: ['title', 'body', 'button_text', 'button_url'] },
};
export const STATUSES = { outage: '🔴 Outage', degraded: '🟠 Degraded', resolved: '🟢 Resolved' };
export const DEFAULT_TYPE = 'headsup';
export const DEFAULT_STATUS = 'outage';

export function fieldError(field, message) {
  return Object.assign(new Error(message), { field });
}

const mrkdwn = (text) => ({ type: 'mrkdwn', text });
const linkButton = (text, url) => ({ type: 'button', action_id: 'link', style: 'primary', text: { type: 'plain_text', text }, url });

// Builds the message blocks from the flattened modal values. Throws an Error
// with `field` naming the modal input to blame.
export function composeBlocks(values, userId) {
  const { type, status, subtitle, image_url, button_text, button_url } = values;
  const title = values.title.trim();
  const body = values.body.trim();
  if (!title) throw fieldError('title', 'Add a title');
  if (title.length > 150) throw fieldError('title', 'Keep the title under 150 characters');
  if (!body) throw fieldError('body', 'Add a body');
  if (button_text && !button_url) throw fieldError('button_url', 'Add the button URL too');
  if (button_url && !button_text) throw fieldError('button_text', 'Add a button label too');

  const blocks = [];
  if (type === 'headsup') {
    blocks.push({ type: 'markdown', text: `## ${title}\n\n${body}` });
    if (button_url) blocks.push({ type: 'actions', elements: [linkButton(button_text, button_url)] });
  } else {
    const card = { type: 'card', title: mrkdwn(type === 'incident' ? `${STATUSES[status]} · ${title}` : title) };
    if (subtitle) card.subtitle = mrkdwn(subtitle);
    if (image_url) card.hero_image = { type: 'image', image_url, alt_text: title };
    if (button_url) card.actions = [linkButton(button_text, button_url)];
    blocks.push(card, { type: 'markdown', text: body });
  }
  blocks.push({ type: 'context', elements: [mrkdwn(`posted by <@${userId}>`)] });
  return blocks;
}
