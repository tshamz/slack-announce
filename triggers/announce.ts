import type { Trigger } from "deno-slack-sdk/types.ts";
import { TriggerContextData, TriggerTypes } from "deno-slack-api/mod.ts";
import { AnnounceWorkflow } from "../workflows/announce.ts";

// Shortcut (link) trigger: run from the channel's shortcuts menu, or from the
// trigger link pasted or bookmarked in the channel. Create once with `slack trigger create`.
const announceTrigger: Trigger<typeof AnnounceWorkflow.definition> = {
  type: TriggerTypes.Shortcut,
  name: "Announce",
  description: "Post an announcement that stands out in this channel",
  workflow: `#/workflows/${AnnounceWorkflow.definition.callback_id}`,
  inputs: {
    interactivity: { value: TriggerContextData.Shortcut.interactivity },
    channel: { value: TriggerContextData.Shortcut.channel_id },
    user: { value: TriggerContextData.Shortcut.user_id },
  },
};

export default announceTrigger;
