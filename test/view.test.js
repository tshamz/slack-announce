import { test } from 'node:test';
import assert from 'node:assert/strict';
import { announceView, readValues, emptyValues, withType } from '../lib/view.js';

const filled = { type: 'incident', color: '#e01e5a', title: 'Down', body: 'API 500s', image_url: 'https://x/i.png', button_text: 'Status', button_url: 'https://x/s', json: '' };

// Simulate what Slack sends back for a view built from `values`.
function slackState(view) {
  const state = {};
  for (const b of view.blocks) {
    const el = b.element;
    state[b.block_id] = { [el.action_id]: el.type === 'static_select' ? { selected_option: el.initial_option ?? null } : { value: el.initial_value ?? null } };
  }
  return state;
}

test('values round-trip through the view and back', () => {
  const view = announceView('C1', filled);
  assert.equal(view.private_metadata, 'C1');
  assert.equal(view.callback_id, 'announce');
  assert.deepEqual(readValues(slackState(view)), filled);
});

test('empty values round-trip as empty strings with defaults', () => {
  const view = announceView('C1', emptyValues());
  assert.deepEqual(readValues(slackState(view)), { ...emptyValues() });
  assert.equal(emptyValues().type, 'headsup');
  assert.equal(emptyValues().color, '#f2c744');
});

test('block ids are the eight field names in order and the type select dispatches', () => {
  const view = announceView('C1', emptyValues());
  assert.deepEqual(view.blocks.map((b) => b.block_id), ['type', 'color', 'title', 'body', 'image_url', 'button_text', 'button_url', 'json']);
  assert.equal(view.blocks[0].dispatch_action, true);
  assert.equal(view.blocks.filter((b) => b.optional).length, 4);
});

test('withType sets the color for a preset and keeps it for custom', () => {
  assert.equal(withType(filled, 'release').color, '#2eb67d');
  assert.equal(withType({ ...filled, color: '#abcdef' }, 'custom').color, '#abcdef');
  assert.equal(withType(filled, 'custom').type, 'custom');
});
