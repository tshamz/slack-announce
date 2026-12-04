# `/announce` Slack App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Bolt app where `/announce` in a channel opens a modal (color + Block Kit JSON) and posts the blocks to that channel inside one colored attachment.

**Architecture:** One pure module turns the modal input into a `chat.postMessage` payload (or throws a field-tagged error); one Bolt file wires the slash command, the modal and the submission to it. Socket Mode, so no HTTP server. A checked-in manifest creates the Slack app.

**Tech Stack:** Node 24, plain JavaScript (ESM), `@slack/bolt`, `node:test`. Railway for hosting.

**Spec:** `docs/superpowers/specs/2026-12-04-announce-app-design.md`

## Global Constraints

- Node 24 (`.nvmrc` = `24`), npm, no build step, no TypeScript.
- Never rewrite the user's blocks; a full `{"attachments": [...]}` payload passes through untouched.
- Tokens only from env: `SLACK_BOT_TOKEN`, `SLACK_APP_TOKEN`. `.env.example` lists names only. `.env` is gitignored.
- Default color `#f2c744`. Bot scopes exactly `commands`, `chat:write`, `chat:write.public`. App token scope `connections:write`.
- Posting target is `command.channel_id`; no channel picker.

## Review Focus

1. JSON that parses but is not blocks (`"hi"`, `42`, `{}`) must show a json-field error, not post an empty message. (Task 1 test)
2. Empty or whitespace JSON box must show a json-field error. (Task 1 test)
3. Color not `#rrggbb` (`f2c744`, `#fff`, `red`) must show a color-field error. (Task 1 test)
4. Run in a private channel the bot is not in: Slack returns `not_in_channel` or `channel_not_found`; the modal must say to invite the bot, not just echo the code. (Task 2 test)
5. Slack `invalid_blocks` (for example more than 50 blocks) must surface on the json field with Slack's error code. (Task 2 test)

---

### Task 1: Scaffold and the payload builder

**Files:**
- Create: `package.json`, `.nvmrc`, `.gitignore`, `.env.example`
- Create: `lib/payload.js`
- Test: `test/payload.test.js`

**Interfaces:**
- Produces: `buildPayload(jsonText: string, color: string): { attachments: object[] }`. Throws `Error` with `err.field` set to `'json'` or `'color'` and a human-readable `err.message`.
- Produces: `DEFAULT_COLOR = '#f2c744'`.

- [ ] **Step 1: Init the repo and package**

```bash
cd ~/Code/slack-announce && git init -b main
npm init -y
npm pkg set type=module scripts.start="node app.js" scripts.test="node --test" engines.node=">=24"
npm install @slack/bolt
printf '24\n' > .nvmrc
printf 'node_modules/\n.env\n' > .gitignore
printf 'SLACK_BOT_TOKEN=\nSLACK_APP_TOKEN=\n' > .env.example
```

- [ ] **Step 2: Write the failing tests** in `test/payload.test.js`

```js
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
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test`
Expected: FAIL, cannot find module `../lib/payload.js`.

- [ ] **Step 4: Implement `buildPayload` and `DEFAULT_COLOR` in `lib/payload.js`**

Color check is `/^#[0-9a-f]{6}$/i`, checked first. Then `JSON.parse` (a parse error becomes a json-field error with "Not valid JSON: <message>"). Accept, in order: an object with an `attachments` array (return `{ attachments }` as parsed); an array (blocks); an object with a `blocks` array. Anything else: json-field error "Paste Block Kit Builder JSON: a blocks array, {\"blocks\": [...]} or {\"attachments\": [...]}". Wrapper is `{ color, fallback: 'Announcement', blocks }`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npm test`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: payload builder wraps Block Kit JSON in a colored attachment"
```

---

### Task 2: Bolt app: command, modal, submission

**Files:**
- Create: `app.js`
- Create: `lib/errors.js`
- Test: `test/errors.test.js`

**Interfaces:**
- Consumes: `buildPayload`, `DEFAULT_COLOR` from `lib/payload.js`.
- Produces: `slackErrorMessage(err: unknown): string` in `lib/errors.js`, mapping a Bolt/Web API error to modal copy.
- Modal: `callback_id` `announce`; `private_metadata` = channel id; block ids `color` and `json`; action ids `color_input` and `json_input`.

- [ ] **Step 1: Write the failing test** in `test/errors.test.js`

```js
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test`
Expected: FAIL, cannot find module `../lib/errors.js`.

- [ ] **Step 3: Implement `slackErrorMessage(err)` in `lib/errors.js`**

Read `err?.data?.error`. For `not_in_channel` / `channel_not_found`: "The bot isn't in this channel. Run `/invite @Announce` here, then try again." Other codes: "Slack rejected the message: <code>". No code: `err.message` or `String(err)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test`
Expected: all PASS.

- [ ] **Step 5: Write `app.js`**

`new App({ token: process.env.SLACK_BOT_TOKEN, appToken: process.env.SLACK_APP_TOKEN, socketMode: true })`. Exit with a clear message if either env var is missing.

`app.command('/announce')`: `ack()`, then `client.views.open({ trigger_id, view })` with a `modal` titled "Announce", `callback_id: 'announce'`, `private_metadata: body.channel_id`, submit "Post", two `input` blocks: `color` (`plain_text_input`, `initial_value: DEFAULT_COLOR`, label "Sidebar color (#rrggbb)") and `json` (`plain_text_input`, `multiline: true`, label "Block Kit JSON", hint "Paste from Block Kit Builder: a blocks array, {\"blocks\": [...]} or {\"attachments\": [...]}").

`app.view('announce')`: read the two values from `view.state.values`, call `buildPayload`; on throw `ack({ response_action: 'errors', errors: { [err.field]: err.message } })`. Otherwise `client.chat.postMessage({ channel: view.private_metadata, ...payload })`; on throw `ack({ response_action: 'errors', errors: { json: slackErrorMessage(err) } })`; on success `ack()`. Post before ack so the error can land in the modal; Slack allows 3 s.

`await app.start()` then log "⚡ /announce running".

- [ ] **Step 6: Smoke-check syntax**

Run: `node --check app.js && npm test`
Expected: no output from `--check`; tests PASS.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: /announce modal posts Block Kit JSON as a colored attachment"
```

---

### Task 3: Manifest, README, Railway

**Files:**
- Create: `manifest.json`
- Create: `README.md`

**Interfaces:**
- Consumes: command name `/announce`, scopes and env names from Global Constraints.

- [ ] **Step 1: Write `manifest.json`**

`display_information.name` "Announce"; `features.bot_user` `{ display_name: "Announce", always_online: true }`; `features.slash_commands` one entry `{ command: "/announce", description: "Post a Block Kit announcement in this channel", should_escape: false }`; `oauth_config.scopes.bot` `["commands", "chat:write", "chat:write.public"]`; `settings` `{ interactivity: { is_enabled: true }, org_deploy_enabled: false, socket_mode_enabled: true, token_rotation_enabled: false }`.

- [ ] **Step 2: Validate it is JSON**

Run: `node -e "JSON.parse(require('fs').readFileSync('manifest.json','utf8'))" && echo ok`
Expected: `ok`.

- [ ] **Step 3: Write `README.md`**

Sections, each a numbered list of commands or clicks, no prose paragraphs:
1. Create the Slack app: api.slack.com/apps → Create New App → From a manifest → paste `manifest.json` → Install to Workspace → copy Bot User OAuth Token (`xoxb-`). Basic Information → App-Level Tokens → Generate with `connections:write` → copy (`xapp-`).
2. Run locally: `cp .env.example .env`, fill both, `node --env-file=.env app.js`.
3. Use: in the target channel type `/announce`, paste Builder JSON, pick a color, Post. Private channel: `/invite @Announce` first.
4. Deploy on Railway: New Project → Deploy from GitHub repo (or `railway init && railway up` with the CLI) → Variables: `SLACK_BOT_TOKEN`, `SLACK_APP_TOKEN` → no public domain needed (Socket Mode). Note the plan check: free tier may be a one-time trial credit.
5. Caveat: attachments are Slack-legacy; the color bar has no block replacement. If Slack drops it, change `buildPayload` to return `{ blocks }`.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "docs: manifest, setup and Railway deploy steps"
```
