import { Manifest } from "deno-slack-sdk/mod.ts";
import { AnnounceWorkflow } from "./workflows/announce.ts";
import { PreviewsDatastore } from "./datastores/previews.ts";

export default Manifest({
  name: "Announce",
  description: "Post a Block Kit announcement in this channel, inside a colored attachment.",
  icon: "assets/icon.png",
  workflows: [AnnounceWorkflow],
  datastores: [PreviewsDatastore],
  outgoingDomains: ["hooks.slack.com"], // response_url, to remove the ephemeral preview
  botScopes: ["commands", "chat:write", "chat:write.public", "datastore:read", "datastore:write"],
});
