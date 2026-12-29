type Key =
  "groupPassword" | "nickname" | "quality" | "camera" | "codec" | "theme";

// Browsers may block the storage, for example in private windows. The app then
// works without remembering anything.
const PREFIX = "viewparty:";

export function recall(key: Key): string | null {
  try {
    return localStorage.getItem(PREFIX + key);
  } catch {
    return null;
  }
}

export function remember(key: Key, value: string): void {
  try {
    localStorage.setItem(PREFIX + key, value);
  } catch {}
}

export function forget(key: Key): void {
  try {
    localStorage.removeItem(PREFIX + key);
  } catch {}
}
