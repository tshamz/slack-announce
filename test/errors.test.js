import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slackErrorMessage } from '../lib/errors.js';

const slackErr = (code) => ({ data: { error: code } });

test('not_in_channel and channel_not_found tell the user to invite the bot', () => {
  for (const code of ['not_in_channel', 'channel_not_found']) {
    assert.match(slackErrorMessage(slackErr(code)), /invite @Announce/);
  }
});

test('other Slack errors show the code', () => {
  assert.match(slackErrorMessage(slackErr('invalid_blocks')), /invalid_blocks/);
});

test('non-Slack errors show the message', () => {
  assert.match(slackErrorMessage(new Error('boom')), /boom/);
});

test('reads the error code from a Deno SDK response object too', () => {
  assert.match(slackErrorMessage({ ok: false, error: 'not_in_channel' }), /invite @Announce/);
  assert.match(slackErrorMessage({ ok: false, error: 'invalid_blocks' }), /invalid_blocks/);
});
