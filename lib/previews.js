import { randomUUID } from 'node:crypto';

// shortcut: in-memory, lost on restart; move to a KV store when the app runs more than one instance
const previews = new Map();

export function savePreview(entry) {
  const id = randomUUID();
  previews.set(id, entry);
  return id;
}

export function takePreview(id) {
  const entry = previews.get(id);
  previews.delete(id);
  return entry;
}
