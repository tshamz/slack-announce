# slack-announce

`/announce` in a Slack channel opens a modal. Paste Block Kit Builder JSON, pick a sidebar color, hit Post. The blocks go out in that channel inside one colored attachment, so the announcement stands out from chat.

## 1. Create the Slack app

1. https://api.slack.com/apps → **Create New App** → **From a manifest** → pick the workspace → paste `manifest.json` → Create.
2. **Install to Workspace**. Copy the **Bot User OAuth Token** (`xoxb-…`).
3. **Basic Information** → **App-Level Tokens** → **Generate Token and Scopes** → add `connections:write` → Generate. Copy it (`xapp-…`).

## 2. Run locally

```bash
cp .env.example .env   # fill in both tokens
node --env-file=.env app.js
```

## 3. Use it

1. In the channel the announcement is for, type `/announce`.
2. Pick a type (Release, Incident, Heads-up set the sidebar color; Custom keeps whatever you type), then fill title, body (mrkdwn), and optionally an image URL and a button. Prefer raw blocks? Paste Block Kit Builder JSON under **Advanced** and it replaces the fields above. A `blocks` array, `{"blocks": [...]}` or a full `{"attachments": [...]}` payload are all accepted.
3. **Preview** shows the message in the channel to you only. **Send** posts it; **Edit** reopens the form with your values; **Cancel** drops it. Previews live in memory: after a restart they expire and you run `/announce` again.

Private channel: run `/invite @Announce` there first. Public channels need nothing.

## 4. Deploy on Railway

1. Push this repo to GitHub (or GitLab).
2. https://railway.com → **New Project** → **Deploy from GitHub repo** → pick it. Railway detects Node and runs `npm start`.
   CLI alternative: `railway init && railway up`.
3. **Variables** → add `SLACK_BOT_TOKEN` and `SLACK_APP_TOKEN`.
4. No public domain or port: the app uses Socket Mode and connects out to Slack.
5. Check the plan: Railway's free tier may be a one-time trial credit; after it, Hobby is about $5/month.

## Caveat

Attachments are Slack-legacy. The colored sidebar has no block equivalent, which is the only reason they're used here. If Slack drops them, change `buildPayload` in `lib/payload.js` to return `{ blocks }` and nothing else changes.
