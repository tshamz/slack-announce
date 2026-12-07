import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composePayload, TYPES, DEFAULT_TYPE } from '../lib/compose.js';

const base = { type: 'release', color: '#2eb67d', title: 'v1', body: 'notes', image_url: '', button_text: '', button_url: '', json: '' };

test('default type is headsup and the table has four entries', () => {
  assert.equal(DEFAULT_TYPE, 'headsup');
  assert.deepEqual(Object.keys(TYPES), ['release', 'incident', 'headsup', 'custom']);
  assert.equal(TYPES.custom.color, null);
});

test('form builds title, body and author inside one colored attachment', () => {
  const { attachments } = composePayload(base, 'U1');
  assert.equal(attachments.length, 1);
  assert.equal(attachments[0].color, '#2eb67d');
  assert.deepEqual(attachments[0].blocks.map((b) => b.type), ['section', 'section', 'context']);
  assert.equal(attachments[0].blocks[0].text.text, '*:rocket: v1*');
  assert.equal(attachments[0].blocks[1].text.text, 'notes');
  assert.equal(attachments[0].blocks[2].elements[0].text, 'posted by <@U1>');
});

test('custom type has no emoji prefix', () => {
  const { attachments } = composePayload({ ...base, type: 'custom', color: '#123456' }, 'U1');
  assert.equal(attachments[0].blocks[0].text.text, '*v1*');
  assert.equal(attachments[0].color, '#123456');
});

test('image and button add image and actions blocks in order', () => {
  const v = { ...base, image_url: 'https://x/y.png', button_text: 'Notes', button_url: 'https://x/notes' };
  const blocks = composePayload(v, 'U1').attachments[0].blocks;
  assert.deepEqual(blocks.map((b) => b.type), ['section', 'section', 'image', 'actions', 'context']);
  assert.equal(blocks[2].alt_text, 'v1');
  assert.equal(blocks[3].elements[0].url, 'https://x/notes');
  assert.equal(blocks[3].elements[0].action_id, 'link'); // so the click can be acked
});

test('json override ignores the form and parses as before', () => {
  const section = { type: 'section', text: { type: 'mrkdwn', text: 'raw' } };
  const out = composePayload({ ...base, title: '', json: JSON.stringify([section]) }, 'U1');
  assert.deepEqual(out.attachments[0].blocks, [section]);
});

for (const [field, patch] of [['title', { title: '' }], ['body', { body: ' ' }], ['button_url', { button_text: 'Go' }], ['button_text', { button_url: 'https://x' }], ['color', { color: 'red' }]]) {
  test(`errors on ${field}`, () => {
    assert.throws(() => composePayload({ ...base, ...patch }, 'U1'), (e) => e.field === field);
  });
}
