# `/announce` composer form and preview (design)

Date: 2026-12-07. Approved in conversation. Extends `2026-12-04-announce-app-design.md`.

## Intent

Make the modal a composer, not a paste target: a form that builds the blocks, and a preview step before anything is posted.

## Modal (A)

Fields, top to bottom, block ids in parentheses: Type select (`type`: Release `#2eb67d` :rocket:, Incident `#e01e5a` :rotating_light:, Heads-up `#f2c744` :loudspeaker:, Custom), Color hex (`color`, updated live when Type changes to a non-Custom type), Title (`title`), Body mrkdwn (`body`), Image URL (`image_url`, optional), Button label (`button_text`, optional) and Button URL (`button_url`, optional, both or neither), Advanced Block Kit JSON (`json`, optional; when filled it replaces the form fields entirely and is parsed exactly as before).

Blocks assembled from the form, inside one attachment with the chosen color: `*{emoji} {title}*` section, body section, image block (alt text = title) when given, actions block with one url button when given, and a context line `posted by <@user>`.

Validation errors land on the field they belong to: `title`/`body` required unless `json` is filled; `button_text`/`button_url` both or neither; `color` must be `#rrggbb`; `json` errors as today.

## Preview (B)

Submit sends an ephemeral copy to the submitter in the channel, rendered as it will post, with three buttons: **Send** posts the real message and removes the preview; **Edit** reopens the modal with the values filled in, then removes the preview; **Cancel** removes it. Pending previews live in memory keyed by a random id; a restart loses them and Send/Edit then say "Preview expired, run /announce again." (shortcut, noted in code).

## Unchanged

Channel = where the command was typed. Colored attachment wrapper. Tokens, hosting, scopes (`chat:write` covers `chat.postEphemeral`). No retries on the Web API client.

## Non-goals

Rich text editor, scheduling, saved drafts, multi-channel, persistence of previews.

## Constraint

`views.update` keeps a typed value while a block id stays the same and ignores a new `initial_value` there. So the color block id carries the type (`color_<type>`): picking a preset re-renders the field with its color, every other id stays fixed so typed text survives.
