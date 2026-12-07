import { test } from 'node:test';
import assert from 'node:assert/strict';
import { savePreview, takePreview } from '../lib/previews.js';

test('a preview can be taken exactly once', () => {
  const entry = { channel: 'C1', userId: 'U1', payload: { attachments: [] }, values: {} };
  const id = savePreview(entry);
  assert.equal(typeof id, 'string');
  assert.equal(takePreview(id), entry);
  assert.equal(takePreview(id), undefined);
  assert.equal(takePreview('nope'), undefined);
});
