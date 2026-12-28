import { toHex } from "./hash.ts";

// Slow on purpose. Everyone in the room can read the hash, which LiveKit keeps with the
// room, and people often reuse passwords.
const ITERATIONS = 210_000;
const HASH_BYTES = 32;

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return `${ITERATIONS}.${toHex(salt)}.${await derive(password, salt, ITERATIONS)}`;
}

export async function isPassword(
  password: string,
  saved: string,
): Promise<boolean> {
  const [iterations, salt = "", hash] = saved.split(".");
  if (Number(iterations) !== ITERATIONS || !/^([0-9a-f]{2})+$/.test(salt)) {
    return false;
  }
  return (await derive(password, fromHex(salt), ITERATIONS)) === hash;
}

async function derive(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    HASH_BYTES * 8,
  );
  return toHex(new Uint8Array(bits));
}

function fromHex(text: string): Uint8Array<ArrayBuffer> {
  const pairs = text.match(/../g) ?? [];
  return new Uint8Array(pairs.map((pair) => Number.parseInt(pair, 16)));
}
