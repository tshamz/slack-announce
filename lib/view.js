import { TYPES, DEFAULT_TYPE } from './compose.js';
import { DEFAULT_COLOR } from './payload.js';

const FIELDS = ['type', 'color', 'title', 'body', 'image_url', 'button_text', 'button_url', 'json'];
const OPTIONAL = new Set(['image_url', 'button_text', 'button_url', 'json']);

const plain = (text) => ({ type: 'plain_text', text });
const option = (id) => ({ text: plain(TYPES[id].label), value: id });

export function emptyValues() {
  return Object.fromEntries(FIELDS.map((f) => [f, f === 'type' ? DEFAULT_TYPE : f === 'color' ? DEFAULT_COLOR : '']));
}

// Sets the type; presets bring their color, Custom keeps whatever is typed.
export function withType(values, type) {
  return { ...values, type, color: TYPES[type]?.color ?? values.color };
}

// Slack keeps a typed value across views.update while the block id is unchanged, so the
// color block id carries the type: picking a preset re-renders the field with its color.
export function blockId(field, values) {
  return field === 'color' ? `color_${values.type}` : field;
}

export function readValues(stateValues) {
  const out = emptyValues();
  const colorKey = Object.keys(stateValues ?? {}).find((k) => k.startsWith('color_'));
  for (const f of FIELDS) {
    const el = stateValues?.[f === 'color' ? colorKey : f]?.[`${f}_input`];
    const v = f === 'type' ? el?.selected_option?.value : el?.value;
    if (v) out[f] = v;
  }
  return out;
}

function element(f, values) {
  const action_id = `${f}_input`;
  if (f === 'type') {
    return { type: 'static_select', action_id, options: Object.keys(TYPES).map(option), initial_option: option(values.type) };
  }
  const type = f === 'image_url' || f === 'button_url' ? 'url_text_input' : 'plain_text_input';
  const el = { type, action_id };
  if (f === 'body' || f === 'json') el.multiline = true;
  if (values[f]) el.initial_value = values[f]; // Slack rejects an empty initial_value
  return el;
}

const LABELS = {
  type: 'Type',
  color: 'Sidebar color (#rrggbb)',
  title: 'Title',
  body: 'Body (mrkdwn)',
  image_url: 'Image URL',
  button_text: 'Button label',
  button_url: 'Button URL',
  json: 'Advanced: Block Kit JSON (replaces the fields above)',
};

export function announceView(channelId, values) {
  return {
    type: 'modal',
    callback_id: 'announce',
    private_metadata: channelId,
    title: plain('Announce'),
    submit: plain('Preview'),
    close: plain('Cancel'),
    blocks: FIELDS.map((f) => {
      const block = { type: 'input', block_id: blockId(f, values), label: plain(LABELS[f]), element: element(f, values) };
      if (f === 'type') block.dispatch_action = true;
      if (OPTIONAL.has(f)) block.optional = true;
      if (f === 'json') block.hint = plain('Paste from Block Kit Builder: a blocks array, {"blocks": [...]} or {"attachments": [...]}');
      return block;
    }),
  };
}
