# slack-announce

**Announce** is a Slack-hosted app (Run on Slack, Deno Slack SDK). Start it from a channel, pick Release, Incident or Heads-up, fill in the fields, check the preview right there in the channel (only you see it), hit Post. Releases and incidents render as cards, heads-ups as markdown, so they stand out from chat.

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
2. Pick a type; the fields change with it.
   - **Release**: title, subtitle, body (markdown), image URL, button. Renders as a card with the body under it.
   - **Incident**: status (Outage / Degraded / Resolved), title, subtitle, body, button. Same card, status in the title.
   - **Heads-up**: title, body, button. Renders as markdown with a heading.
3. **Preview** posts the announcement in the channel, visible only to you, with three buttons under it: **Post** sends it for real, **Edit** reopens the form with your values, **Cancel** drops it.

Private channel: run `/invite @Announce` there first. Public channels need nothing.

## Layout

- `manifest.ts`: app name, scopes, workflow, datastore.
- `workflows/announce.ts`, `triggers/announce.ts`: one workflow, one shortcut trigger passing channel, user and interactivity.
- `functions/announce.ts`: opens the modal, handles the type change, the submission and the preview buttons; completes when you Post or Cancel.
- `datastores/previews.ts`: the form values of a pending preview, between submit and Post/Edit/Cancel.
- `lib/compose.js` (values → blocks), `lib/view.js` (values ↔ modal), `lib/errors.js`: pure, tested in `test/`.

## Caveat

`card` and `markdown` are recent Block Kit blocks; `alert` is modal-only, which is why incidents carry their status in the card title. If a card ever stops rendering in messages, `lib/compose.js` is the only file to touch.
