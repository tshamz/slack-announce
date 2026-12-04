// Maps a Slack Web API error (err.data.error) to copy for the modal.
export function slackErrorMessage(err) {
  const code = err?.data?.error;
  if (code === 'not_in_channel' || code === 'channel_not_found') {
    return "The bot isn't in this channel. Run `/invite @Announce` here, then try again.";
  }
  if (code) return `Slack rejected the message: ${code}`;
  return err?.message ?? String(err);
}
