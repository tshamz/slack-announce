# Composer form and preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the `/announce` modal into a form (type, color, title, body, image, button, advanced JSON) and add an ephemeral preview with Send / Edit before posting.

**Architecture:** Three pure modules (`lib/compose.js` builds the payload from flattened form values; `lib/view.js` builds the modal from those values and reads them back from `view.state`; `lib/previews.js` is an in-memory store) and `app.js` wiring four handlers: command, type-change action, view submission, preview Send/Edit actions.

**Tech Stack:** as before (Node 24, ESM, `@slack/bolt`, `node:test`).

**Spec:** `docs/superpowers/specs/2026-12-07-composer-and-preview-design.md`

## Global Constraints

- Block ids: `type`, `color`, `title`, `body`, `image_url`, `button_text`, `button_url`, `json`. Action id of each input: `<block_id>_input`. Flattened values object uses the block ids as keys, strings, `''` when empty.
- Type table: `release` {label Release, color `#2eb67d`, emoji `:rocket:`}, `incident` {Incident, `#e01e5a`, `:rotating_light:`}, `headsup` {Heads-up, `#f2c744`, `:loudspeaker:`}, `custom` {Custom, color null, emoji `''`}. Default type `headsup`.
- Never rewrite user JSON; `json` filled means the form fields are ignored.
- `fieldError(field, message)` from `lib/payload.js` is the only way to signal a field error.

## Review Focus

1. Type Custom with a hand-typed color must keep that color through a type change back and forth. (Task 2 test: `announceView` passes `values.color` back as `initial_value`.)
2. Button label without URL, or URL without label, must error on the empty one, not post a broken actions block. (Task 1 test)
3. Title present, body empty must error on `body`, not post. (Task 1 test)
4. Send clicked twice, or after a restart, must not double-post: the store yields each preview once. (Task 3 test)
5. Edit must reopen with the same values, including the JSON override if that was used. (Task 3: values stored with the preview; Task 2 test covers view round-trip.)

---

### Task 1: `lib/compose.js`

**Files:**
- Modify: `lib/payload.js` (export `fieldError`)
- Create: `lib/compose.js`
- Test: `test/compose.test.js`

**Interfaces:**
- Consumes: `buildPayload`, `fieldError` from `lib/payload.js`.
- Produces: `TYPES` (table above, keyed by id, each `{ label, color, emoji }`), `DEFAULT_TYPE = 'headsup'`, `composePayload(values, userId): { attachments }` where `values` is the flattened object.

- [ ] **Step 1: Write the failing tests** in `test/compose.test.js`

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, cannot find module `../lib/compose.js`.

- [ ] **Step 3: Export `fieldError` from `lib/payload.js`; implement `lib/compose.js`**

`composePayload`: validate color first (same regex, same message as `buildPayload`); if `values.json.trim()` return `buildPayload(values.json, values.color)`; require `title.trim()` and `body.trim()`; button fields both-or-neither (error on the empty one: "Add a button label too" / "Add the button URL too"); build blocks per spec; return `{ attachments: [{ color, fallback: title, blocks }] }`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: all PASS (previous 17 plus these).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: compose the announcement from form fields, JSON as override"
```

---

### Task 2: `lib/view.js`

**Files:**
- Create: `lib/view.js`
- Test: `test/view.test.js`

**Interfaces:**
- Consumes: `TYPES`, `DEFAULT_TYPE` from `lib/compose.js`; `DEFAULT_COLOR` from `lib/payload.js`.
- Produces: `emptyValues(): values` (type `DEFAULT_TYPE`, color `DEFAULT_COLOR`, everything else `''`); `announceView(channelId, values): view` (modal, `callback_id: 'announce'`, `private_metadata: channelId`); `readValues(stateValues): values` (from `view.state.values`); `withType(values, type): values` (sets `type`; sets `color` to the type's color unless the type's color is null).

- [ ] **Step 1: Write the failing tests** in `test/view.test.js`

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, cannot find module `../lib/view.js`.

- [ ] **Step 3: Implement `lib/view.js`**

Inputs: `type` is `static_select` with options from `TYPES` (`initial_option` = the current type), `dispatch_action: true` on its input block; `color`, `title` plain_text_input; `body` multiline; `image_url`, `button_url` are `url_text_input`; `button_text` plain_text_input; `json` multiline with the existing hint. `optional: true` on `image_url`, `button_text`, `button_url`, `json`. Only set `initial_value`/`initial_option` when the value is non-empty (Slack rejects empty `initial_value`). `readValues` maps `selected_option?.value` for the select and `value ?? ''` for the rest, defaulting `type`/`color` to the defaults when missing.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test`
Expected: all PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: modal view builder with typed presets and value round-trip"
```

---

### Task 3: previews and wiring

**Files:**
- Create: `lib/previews.js`
- Modify: `app.js`
- Modify: `README.md` (section 3 "Use it": preview step)
- Test: `test/previews.test.js`

**Interfaces:**
- Consumes: `composePayload` (Task 1); `announceView`, `readValues`, `emptyValues`, `withType` (Task 2); `slackErrorMessage` (existing).
- Produces: `savePreview(entry): id` and `takePreview(id): entry | undefined` in `lib/previews.js`; `entry = { channel, userId, payload, values }`.

- [ ] **Step 1: Write the failing test** in `test/previews.test.js`

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL, cannot find module `../lib/previews.js`.

- [ ] **Step 3: Implement `lib/previews.js`**

`Map` + `crypto.randomUUID()`. Comment: `shortcut: in-memory, lost on restart; move to a KV store when the app runs more than one instance`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: all PASS.

- [ ] **Step 5: Rewire `app.js`**

- `/announce`: `views.open(trigger_id, announceView(channel_id, emptyValues()))`.
- `app.action('type_input')`: `ack()`, then `values = withType(readValues(body.view.state.values), action.selected_option.value)`, `client.views.update({ view_id: body.view.id, hash: body.view.hash, view: announceView(body.view.private_metadata, values) })`.
- `app.view('announce')`: `values = readValues(view.state.values)`; `composePayload(values, body.user.id)` with the existing field-error ack; then `client.chat.postEphemeral({ channel, user, text: 'Preview', blocks: [context "Preview, only you can see this. Send posts it to the channel.", actions [Send primary `preview_send`, Edit `preview_edit`] with `value: id`], attachments: payload.attachments })` where `id = savePreview({ channel, userId, payload, values })`; Slack error → existing `json`-field ack; success → `ack()`.
- `app.action('preview_send')`: `ack()`; `entry = takePreview(action.value)`; missing → `respond({ text: 'Preview expired, run /announce again.', replace_original: true })`; else `chat.postMessage({ channel, ...payload })` then `respond({ delete_original: true })`; on post error `respond({ text: slackErrorMessage(err), replace_original: true })`.
- `app.action('preview_edit')`: `ack()`; `entry = takePreview(action.value)`; missing → same expired text; else `respond({ delete_original: true })` and `views.open(body.trigger_id, announceView(entry.channel, entry.values))`.

- [ ] **Step 6: Update README section 3** to: fill the form (or paste JSON under Advanced), Post shows a preview only you can see, Send posts it, Edit reopens the form.

- [ ] **Step 7: Verify**

Run: `node --check app.js && npm test`
Expected: no output from `--check`; all PASS.

- [ ] **Step 8: Commit**

```bash
git add -A && git commit -m "feat: ephemeral preview with Send and Edit before posting"
```
