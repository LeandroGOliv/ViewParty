/**
 * Turns the secret of a browser tab into the identity that the others see. The same tab
 * gets the same identity, so reloading the page replaces its old connection. Nobody can
 * go back from the identity to the secret, or could take someone else's place.
 */
export async function createIdentity(
  code: string,
  seat: string,
): Promise<string> {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${code}:${seat}`),
  );
  return Array.from(new Uint8Array(hash), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}
