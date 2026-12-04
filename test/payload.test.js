import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPayload, DEFAULT_COLOR } from '../lib/payload.js';

const section = { type: 'section', text: { type: 'mrkdwn', text: 'hi' } };

test('wraps {"blocks": [...]} in one colored attachment with a fallback', () => {
  const out = buildPayload(JSON.stringify({ blocks: [section] }), '#f2c744');
  assert.deepEqual(out, { attachments: [{ color: '#f2c744', fallback: 'Announcement', blocks: [section] }] });
});

test('accepts a bare array of blocks', () => {
  const out = buildPayload(JSON.stringify([section]), DEFAULT_COLOR);
  assert.deepEqual(out.attachments[0].blocks, [section]);
  assert.equal(out.attachments[0].color, '#f2c744');
});

test('passes a full attachments payload through untouched', () => {
  const payload = { attachments: [{ color: '#000000', blocks: [section] }, { color: '#ffffff', blocks: [] }] };
  assert.deepEqual(buildPayload(JSON.stringify(payload), '#f2c744'), payload);
});

for (const bad of ['', '   ', '{not json', '"hi"', '42', '{}', '{"blocks": "x"}']) {
  test(`rejects ${JSON.stringify(bad)} on the json field`, () => {
    assert.throws(() => buildPayload(bad, '#f2c744'), (e) => e.field === 'json' && e.message.length > 0);
  });
}

for (const bad of ['f2c744', '#fff', 'red', '']) {
  test(`rejects color ${JSON.stringify(bad)} on the color field`, () => {
    assert.throws(() => buildPayload(JSON.stringify([section]), bad), (e) => e.field === 'color');
  });
}
