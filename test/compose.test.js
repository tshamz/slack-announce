import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composeBlocks, TYPES, STATUSES, DEFAULT_TYPE } from '../lib/compose.js';

const base = { type: 'release', status: 'outage', title: 'v1', subtitle: '', body: 'notes', image_url: '', button_text: '', button_url: '' };
const types = (blocks) => blocks.map((b) => b.type);

test('three types with their own field lists; heads-up is the default', () => {
  assert.deepEqual(Object.keys(TYPES), ['release', 'incident', 'headsup']);
  assert.deepEqual(TYPES.release.fields, ['title', 'subtitle', 'body', 'image_url', 'button_text', 'button_url']);
  assert.deepEqual(TYPES.incident.fields, ['status', 'title', 'subtitle', 'body', 'button_text', 'button_url']);
  assert.deepEqual(TYPES.headsup.fields, ['title', 'body', 'button_text', 'button_url']);
  assert.equal(DEFAULT_TYPE, 'headsup');
  assert.deepEqual(Object.keys(STATUSES), ['outage', 'degraded', 'resolved']);
});

test('release: card (title, subtitle, hero, button) then markdown body then author', () => {
  const v = { ...base, subtitle: 'prod', image_url: 'https://x/i.png', button_text: 'Notes', button_url: 'https://x/n' };
  const blocks = composeBlocks(v, 'U1');
  assert.deepEqual(types(blocks), ['card', 'markdown', 'context']);
  const card = blocks[0];
  assert.equal(card.title.text, 'v1');
  assert.equal(card.subtitle.text, 'prod');
  assert.equal(card.hero_image.image_url, 'https://x/i.png');
  assert.equal(card.hero_image.alt_text, 'v1');
  assert.deepEqual(card.actions.map((b) => [b.action_id, b.url, b.text.text]), [['link', 'https://x/n', 'Notes']]);
  assert.equal(blocks[1].text, 'notes');
  assert.equal(blocks[2].elements[0].text, 'posted by <@U1>');
});

test('release without optional fields: card has only a title', () => {
  const card = composeBlocks(base, 'U1')[0];
  assert.deepEqual(Object.keys(card).sort(), ['title', 'type']);
});

test('incident: status emoji prefixes the card title', () => {
  const blocks = composeBlocks({ ...base, type: 'incident', status: 'degraded' }, 'U1');
  assert.deepEqual(types(blocks), ['card', 'markdown', 'context']);
  assert.equal(blocks[0].title.text, '🟠 Degraded · v1');
});

test('heads-up: markdown heading plus body, button becomes an actions block', () => {
  const blocks = composeBlocks({ ...base, type: 'headsup', button_text: 'Doc', button_url: 'https://x/d' }, 'U1');
  assert.deepEqual(types(blocks), ['markdown', 'actions', 'context']);
  assert.equal(blocks[0].text, '## v1\n\nnotes');
  assert.equal(blocks[1].elements[0].url, 'https://x/d');
  assert.deepEqual(types(composeBlocks({ ...base, type: 'headsup' }, 'U1')), ['markdown', 'context']);
});

for (const [field, patch] of [['title', { title: ' ' }], ['body', { body: '' }], ['button_url', { button_text: 'Go' }], ['button_text', { button_url: 'https://x' }], ['title', { title: 'x'.repeat(151) }]]) {
  test(`errors on ${field} for ${JSON.stringify(patch).slice(0, 30)}`, () => {
    assert.throws(() => composeBlocks({ ...base, ...patch }, 'U1'), (e) => e.field === field);
  });
}
