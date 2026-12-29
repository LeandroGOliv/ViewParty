import { hash } from "./hash.ts";

/**
 * Turns the secret of a browser tab into the identity that the others see. The same tab
 * gets the same identity, so reloading the page replaces its old connection. Nobody can
 * go back from the identity to the secret, or could take someone else's place.
 */
export function createIdentity(code: string, seat: string): Promise<string> {
  return hash(`${code}:${seat}`);
}
