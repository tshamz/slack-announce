import { DefineWorkflow, Schema } from "deno-slack-sdk/mod.ts";
import { AnnounceFunction } from "../functions/announce.ts";

export const AnnounceWorkflow = DefineWorkflow({
  callback_id: "announce_workflow",
  title: "Announce",
  description: "Post an announcement that stands out in this channel",
  input_parameters: {
    properties: {
      interactivity: { type: Schema.slack.types.interactivity },
      channel: { type: Schema.slack.types.channel_id },
      user: { type: Schema.slack.types.user_id },
    },
    required: ["interactivity", "channel", "user"],
  },
});

AnnounceWorkflow.addStep(AnnounceFunction, {
  interactivity: AnnounceWorkflow.inputs.interactivity,
  channel: AnnounceWorkflow.inputs.channel,
  user: AnnounceWorkflow.inputs.user,
});
