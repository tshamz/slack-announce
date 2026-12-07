import { test } from 'node:test';
import assert from 'node:assert/strict';
import { announceView, readValues, emptyValues, withType } from '../lib/view.js';
import { TYPES } from '../lib/compose.js';

const filled = { type: 'incident', status: 'resolved', title: 'Down', subtitle: 'API', body: '500s', image_url: '', button_text: 'Status', button_url: 'https://x/s' };

// Simulate what Slack sends back for a view built from `values`.
function slackState(view) {
  const state = {};
  for (const b of view.blocks) {
    const el = b.element;
    state[b.block_id] = { [el.action_id]: el.type === 'static_select' ? { selected_option: el.initial_option ?? null } : { value: el.initial_value ?? null } };
  }
  return state;
}

test('the modal shows the type select then only that type\'s fields', () => {
  for (const type of Object.keys(TYPES)) {
    const view = announceView('C1', { ...emptyValues(), type });
    assert.deepEqual(view.blocks.map((b) => b.block_id), ['type', ...TYPES[type].fields]);
  }
  const view = announceView('C1', emptyValues());
  assert.equal(view.callback_id, 'announce');
  assert.equal(view.private_metadata, 'C1');
  assert.equal(view.blocks[0].dispatch_action, true);
  assert.equal(view.blocks[0].element.type, 'static_select');
});

test('values round-trip through the view and back (fields the type hides stay empty)', () => {
  const view = announceView('C1', filled);
  assert.deepEqual(readValues(slackState(view)), filled);
  assert.equal(announceView('C1', { ...filled, type: 'incident' }).blocks[1].element.type, 'static_select');
});

test('empty values have the defaults and round-trip', () => {
  const e = emptyValues();
  assert.equal(e.type, 'headsup');
  assert.equal(e.status, 'outage');
  assert.deepEqual(readValues(slackState(announceView('C1', e))), e);
});

test('optional fields are marked optional, body is multiline, url fields are url inputs', () => {
  const view = announceView('C1', { ...emptyValues(), type: 'release' });
  const byId = Object.fromEntries(view.blocks.map((b) => [b.block_id, b]));
  assert.deepEqual(view.blocks.filter((b) => b.optional).map((b) => b.block_id), ['subtitle', 'image_url', 'button_text', 'button_url']);
  assert.equal(byId.body.element.multiline, true);
  assert.equal(byId.image_url.element.type, 'url_text_input');
  assert.equal(byId.button_url.element.type, 'url_text_input');
});

test('withType switches the type and keeps everything typed', () => {
  assert.deepEqual(withType(filled, 'release'), { ...filled, type: 'release' });
});
