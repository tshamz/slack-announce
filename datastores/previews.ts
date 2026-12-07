import { DefineDatastore, Schema } from "deno-slack-sdk/mod.ts";

// A submitted announcement waiting on Send / Edit / Cancel in the preview DM.
// Handlers share no memory on Run on Slack, so this is where it waits.
export const PreviewsDatastore = DefineDatastore({
  name: "previews",
  primary_key: "id",
  attributes: {
    id: { type: Schema.types.string },
    channel: { type: Schema.slack.types.channel_id },
    user: { type: Schema.slack.types.user_id },
    payload: { type: Schema.types.string }, // JSON: { attachments }
    values: { type: Schema.types.string }, // JSON: flattened modal values, for Edit
  },
});
