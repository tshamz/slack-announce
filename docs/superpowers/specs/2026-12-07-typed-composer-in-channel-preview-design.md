# Typed composer and in-channel preview (design)

Date: 2026-12-07. Supersedes the modal, preview and attachment parts of the earlier specs.

## Intent

Three known announcement types, each with its own fields and its own Block Kit shape, previewed and approved in the channel it will land in. Nothing leaves the channel.

## Modal

Type select first (Release, Incident, Heads-up; default Heads-up); changing it re-renders the modal with that type's fields, same block ids so typed text survives.

- Release: title, subtitle (optional), body, image URL (optional), button label + URL (optional, both or neither).
- Incident: status (🔴 Outage, 🟠 Degraded, 🟢 Resolved), title, subtitle (optional), body, button.
- Heads-up: title, body, button.

No color field, no JSON paste, no attachments.

## Output (top-level blocks)

- Release and Incident: `card` (hero image, title, subtitle, one primary url button) + `markdown` body + context `posted by <@user>`. Incident's card title is `<status> · <title>`.
- Heads-up: `markdown` with `## title` and the body + optional `actions` button + context.
- `alert` blocks are modal-only per Slack's docs, so incidents carry status in the card title instead. `card` body is capped at 200 characters, so the body is a separate `markdown` block (12k chars; headings, lists, tables, code).

## Preview

Submit posts an ephemeral in the target channel: the exact blocks, a divider, "Preview, only you can see this", and three buttons: **Post** (primary) posts the real message and removes the preview, **Edit** reopens the modal prefilled and removes the preview, **Cancel** (danger) removes it. Ephemerals can only be changed through their `response_url`, so the function calls it directly (`hooks.slack.com` in `outgoingDomains`). Pending previews keep only the flattened values in the `previews` datastore; the post is rebuilt from them.

## Not verified here

Rendering of `card` blocks in messages and of `url` buttons inside a card; the first live run checks both.
