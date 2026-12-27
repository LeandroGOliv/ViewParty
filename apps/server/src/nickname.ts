const MAX_LENGTH = 24;

/** Tidies a nickname, or returns null when it cannot be used. */
export function readNickname(value: unknown): string | null {
  if (typeof value !== "string") return null;

  const nickname = value.trim().replace(/\s+/g, " ");
  const visible = /[\p{L}\p{N}\p{P}\p{S}]/u.test(nickname);
  return visible && nickname.length <= MAX_LENGTH ? nickname : null;
}
