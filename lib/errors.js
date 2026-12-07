// Maps a Slack Web API failure (thrown err.data.error, or a {ok:false,error} response) to modal copy.
export function slackErrorMessage(err) {
  const code = err?.data?.error ?? err?.error;
  if (code === 'not_in_channel' || code === 'channel_not_found') {
    return "The bot isn't in this channel. Run `/invite @Announce` here, then try again.";
  }
  if (code) return `Slack rejected the message: ${code}`;
  return err?.message ?? String(err);
}
