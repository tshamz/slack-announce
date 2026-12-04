# `/announce`: dev-channel announcements that stand out (design)

Date: 2026-12-04. Approved in conversation; short design for a small change.

## Intent

Let anyone in the Slack workspace post an announcement in a dev channel that stands out from ordinary chat: Block Kit Builder JSON rendered inside one colored attachment, so it gets the colored sidebar that plain `blocks` cannot have.

## Goals

- `/announce`, typed in the channel the announcement is for, opens a modal: hex color (prefilled `#f2c744`) and a multiline JSON box.
- Submit posts to that channel (`command.channel_id`) as `attachments: [{ color, blocks }]`.
- Accepts what Block Kit Builder emits: a `{"blocks": [...]}` object, a bare array of blocks, or a full `{"attachments": [...]}` payload, which passes through untouched.
- Bad JSON, or a Slack error (`invalid_blocks`, `not_in_channel`, `channel_not_found`), shows inline in the modal instead of posting.

## Non-goals

No channel picker (the channel is where you typed the command; posting elsewhere means typing it there). No in-Slack preview (Builder is the preview). No scheduling, multi-channel, rich editor, storage or allowlist.

## Anti-goals

Never rewrite the user's blocks. Never keep tokens anywhere but Railway environment variables.

## Constraints

- Slack calls attachments "legacy secondary attachments" and says the color bar has no block alternative. Works today; may degrade later. Keeping the JSON untouched lets the wrapper be dropped without touching anyone's templates.
- Slash commands are workspace-wide; the app only learns the channel from the payload. Private channels need the bot invited; `chat:write.public` covers public channels only.

## Approaches considered

- **A. Modal app (picked).** Bolt, Socket Mode. Zero local setup for posters, bot token in one place. Cost: a process that must stay running (Railway).
- **B. CLI script.** About 20 lines, no process, CI-friendly. Dropped: every poster needs the bot token and a terminal. The wrap function is shared, so B can be added later if CI wants it.

## How (decided)

- Own repo: `~/Code/slack-announce`. Plain JavaScript, Node 24, `@slack/bolt`, Socket Mode. No build step, no TypeScript.
- Slack app from a checked-in `manifest.json`: slash command `/announce`; bot scopes `commands`, `chat:write`, `chat:write.public`; Socket Mode on; app-level token with `connections:write`.
- Env: `SLACK_BOT_TOKEN` (`xoxb-`), `SLACK_APP_TOKEN` (`xapp-`). `.env.example` lists names only.
- Hosting: Railway service from this repo, `npm start`, no public port. Railway's free tier may be a one-time trial credit; verify at deploy time (Hobby is about $5/month otherwise).
- One `node:test` for the parse-and-wrap function (three input shapes, invalid JSON).

## Left to the builder

Modal field labels and error wording. Whether the color field validates `#rrggbb` locally or lets Slack reject it.
