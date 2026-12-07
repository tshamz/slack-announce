# Port to Run on Slack (design)

Date: 2026-12-07. Replaces the Bolt/Railway hosting in `2026-12-04-announce-app-design.md`; the composer and preview behavior from `2026-12-07-composer-and-preview-design.md` stands except where noted.

## Intent

Same app, hosted by Slack (Deno Slack SDK, paid plan) so nothing of ours runs anywhere.

## What changes

- **Entry**: no slash command (Run on Slack apps cannot register one). A workflow `announce` with a shortcut (link) trigger: it appears in the channel's shortcuts menu and as a button wherever its link is pasted or bookmarked. The trigger passes `channel_id`, `user_id` and `interactivity` to one custom function.
- **One function, four handlers**: the function opens the modal and returns `completed: false`; a block-actions handler on `type_input` rebuilds the modal; the view-submission handler composes and posts the preview; block-actions handlers on `preview_send`, `preview_edit`, `preview_cancel` finish the job and complete the function.
- **Preview is a DM** from the app to the submitter (a regular message with a `ts`), not an in-channel ephemeral: Slack-hosted handlers have no `respond()` and cannot delete an ephemeral. Send posts to the channel and rewrites the DM to "Sent to #channel"; Cancel and Edit delete the DM.
- **Pending previews live in a datastore** (`previews`: id, channel, user, payload JSON, values JSON) because handlers share no memory. Deleted on Send and Cancel; Edit deletes it and the next submission writes a new one.
- **Errors**: Deno SDK API calls return `{ ok: false, error }` instead of throwing; `slackErrorMessage` reads that shape too.
- **Tooling**: Deno 2 and the Slack CLI from Homebrew; `deno test` runs the existing `node:test` files; `slack run` for a dev instance, `slack deploy` for production, `slack trigger create` once.

## Unchanged

Modal fields and ids (incl. `color_<type>`), presets, JSON override, attachment wrapper, `posted by` line, validation messages, pure modules `lib/payload.js`, `lib/compose.js`, `lib/view.js`.

## Removed

`app.js`, `@slack/bolt`, `package.json`, `manifest.json`, `.env.example`, `lib/previews.js`, Railway.
