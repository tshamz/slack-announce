import { DEFAULT_STATUS, DEFAULT_TYPE, STATUSES, TYPES } from './compose.js';

const FIELDS = ['type', 'status', 'title', 'subtitle', 'body', 'image_url', 'button_text', 'button_url'];
const SELECTS = { type: Object.fromEntries(Object.entries(TYPES).map(([id, t]) => [id, t.label])), status: STATUSES };
const OPTIONAL = new Set(['subtitle', 'image_url', 'button_text', 'button_url']);
const LABELS = {
  type: 'Type',
  status: 'Status',
  title: 'Title',
  subtitle: 'Subtitle',
  body: 'Body (markdown: lists, tables, code)',
  image_url: 'Image URL',
  button_text: 'Button label',
  button_url: 'Button URL',
};

const plain = (text) => ({ type: 'plain_text', text });
const option = (field, id) => ({ text: plain(SELECTS[field][id]), value: id });

export function emptyValues() {
  return Object.fromEntries(FIELDS.map((f) => [f, f === 'type' ? DEFAULT_TYPE : f === 'status' ? DEFAULT_STATUS : '']));
}

export function withType(values, type) {
  return { ...values, type };
}

// Reads whatever inputs the submitted view had; fields the type hides stay at their defaults.
export function readValues(stateValues) {
  const out = emptyValues();
  for (const f of FIELDS) {
    const el = stateValues?.[f]?.[`${f}_input`];
    const v = SELECTS[f] ? el?.selected_option?.value : el?.value;
    if (v) out[f] = v;
  }
  return out;
}

function element(f, values) {
  const action_id = `${f}_input`;
  if (SELECTS[f]) {
    return { type: 'static_select', action_id, options: Object.keys(SELECTS[f]).map((id) => option(f, id)), initial_option: option(f, values[f]) };
  }
  const el = { type: f.endsWith('_url') ? 'url_text_input' : 'plain_text_input', action_id };
  if (f === 'body') el.multiline = true;
  if (values[f]) el.initial_value = values[f]; // Slack rejects an empty initial_value
  return el;
}

// The type select comes first and, via dispatch_action, re-renders the modal with
// that type's fields. Same block ids across types, so Slack keeps what was typed.
export function announceView(channelId, values) {
  return {
    type: 'modal',
    callback_id: 'announce',
    private_metadata: channelId,
    title: plain('Announce'),
    submit: plain('Preview'),
    close: plain('Cancel'),
    blocks: ['type', ...TYPES[values.type].fields].map((f) => {
      const block = { type: 'input', block_id: f, label: plain(LABELS[f]), element: element(f, values) };
      if (f === 'type') block.dispatch_action = true;
      if (OPTIONAL.has(f)) block.optional = true;
      return block;
    }),
  };
}
