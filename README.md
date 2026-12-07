# slack-announce

**Announce** is a Slack-hosted app (Run on Slack, Deno Slack SDK). Start it from a channel, fill in the form or paste Block Kit JSON, check the preview in your DMs, hit Send. The announcement lands in that channel inside one colored attachment, so it stands out from chat.

## 1. Tooling (once)

```bash
brew install deno slack-cli
```

```bash
slack login
```

`slack login` prints a `/slackauthticket …` command: paste it into Slack, then paste the challenge code back. Needs a paid workspace (Run on Slack requirement).

If Deno fails with `invalid peer certificate: UnknownIssuer`, the network has a TLS-inspecting proxy; put `export DENO_TLS_CA_STORE=system` in your shell profile.

## 2. Develop

```bash
deno task test
```

```bash
slack run
```

`slack run` installs a dev copy of the app (name suffixed "(local)") and streams logs. Create its shortcut once:

```bash
slack trigger create --trigger-def triggers/announce.ts
```

It prints a link. Paste it in the dev channel (Slack unfurls it into a button) or bookmark it there.

## 3. Deploy

```bash
slack deploy
```

```bash
slack trigger create --trigger-def triggers/announce.ts
```

Pick the deployed (non-local) app when asked. The production trigger link is what you bookmark in the real channel. Later deploys keep the trigger.

## 4. Use it

1. In the channel the announcement is for, click the bookmarked **Announce** button (or open the channel's shortcuts menu and pick it).
2. Pick a type (Release, Incident, Heads-up set the sidebar color; Custom keeps whatever you type), fill title and body (mrkdwn), optionally an image URL and a button. Prefer raw blocks? Paste Block Kit Builder JSON under **Advanced**; it replaces the fields above. A `blocks` array, `{"blocks": [...]}` or a full `{"attachments": [...]}` payload are accepted.
3. **Preview** sends the rendered message to your DM with the app. **Send** posts it to the channel; **Edit** reopens the form with your values; **Cancel** drops it.

Private channel: run `/invite @Announce` there first. Public channels need nothing.

## Layout

- `manifest.ts`: app name, scopes, workflow, datastore.
- `workflows/announce.ts`, `triggers/announce.ts`: one workflow, one shortcut trigger passing channel, user and interactivity.
- `functions/announce.ts`: opens the modal, handles the type change, the submission and the preview buttons; completes when you Send or Cancel.
- `datastores/previews.ts`: pending previews between submit and Send/Edit/Cancel.
- `lib/compose.js`, `lib/view.js`, `lib/payload.js`, `lib/errors.js`: pure, tested in `test/`.

## Caveat

Attachments are Slack-legacy. The colored sidebar has no block equivalent, which is the only reason they're used here. If Slack drops them, change the wrappers in `lib/compose.js` and `lib/payload.js` to return `{ blocks }` and nothing else changes.
