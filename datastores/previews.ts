import { DefineDatastore, Schema } from "deno-slack-sdk/mod.ts";

// A submitted announcement waiting on Post / Edit / Cancel under its ephemeral preview.
// Handlers share no memory on Run on Slack, so this is where it waits.
export const PreviewsDatastore = DefineDatastore({
  name: "previews",
  primary_key: "id",
  attributes: {
    id: { type: Schema.types.string },
    channel: { type: Schema.slack.types.channel_id },
    user: { type: Schema.slack.types.user_id },
    values: { type: Schema.types.string }, // JSON: flattened modal values; the post is rebuilt from them
  },
});
