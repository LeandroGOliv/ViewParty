const BYTES = 16;

/** The code is all that is needed to join, so it has 128 random bits. */
export function createRoomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(BYTES));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
