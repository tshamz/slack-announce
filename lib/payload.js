export const DEFAULT_COLOR = '#f2c744';

const HINT = 'Paste Block Kit Builder JSON: a blocks array, {"blocks": [...]} or {"attachments": [...]}';

export function fieldError(field, message) {
  return Object.assign(new Error(message), { field });
}

// Turns the modal input into a chat.postMessage payload. Throws an Error
// with `field` ('json' | 'color') naming the modal input to blame.
export function buildPayload(jsonText, color) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw fieldError('color', 'Use a hex color like #f2c744');

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch (e) {
    throw fieldError('json', `Not valid JSON: ${e.message}`);
  }

  if (Array.isArray(parsed?.attachments)) return { attachments: parsed.attachments };
  const blocks = Array.isArray(parsed) ? parsed : parsed?.blocks;
  if (!Array.isArray(blocks)) throw fieldError('json', HINT);

  return { attachments: [{ color, fallback: 'Announcement', blocks }] };
}
