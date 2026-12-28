// The place of this browser tab in a room. Its secret gives the tab the same identity
// after a reload, so that LiveKit replaces the old connection instead of adding a person.
type SavedSeat = {
  code: string;
  seat: string;
  nickname: string;
  /** Of a locked room, so that a reload does not ask for it again. */
  password?: string | undefined;
};

const KEY = "viewparty:seat";
// A reloaded page may start before the old one lets the seat go.
const HOLD_TIMEOUT_MS = 1000;

export function createSeat(): string {
  // Not randomUUID, which is missing outside HTTPS and localhost.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function recallSeat(code: string): SavedSeat | null {
  try {
    const saved: Partial<SavedSeat> | null = JSON.parse(
      sessionStorage.getItem(KEY) ?? "null",
    );
    return saved?.code === code && saved.seat && saved.nickname
      ? {
          code,
          seat: saved.seat,
          nickname: saved.nickname,
          password: saved.password,
        }
      : null;
  } catch {
    return null;
  }
}

export function rememberSeat(seat: SavedSeat): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(seat));
  } catch {}
}

export function forgetSeat(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {}
}

/**
 * Reserves a seat for this tab. Browsers copy the session of a duplicated tab, and two
 * tabs with one seat would keep disconnecting each other. Returns how to release the
 * seat, or null when another tab has it.
 */
export async function holdSeat(seat: string): Promise<(() => void) | null> {
  const { locks } = navigator;
  if (!locks) return () => {};

  return new Promise((resolve) => {
    locks
      .request(
        `viewparty:seat:${seat}`,
        { signal: AbortSignal.timeout(HOLD_TIMEOUT_MS) },
        () => new Promise<void>((release) => resolve(release)),
      )
      .catch(() => resolve(null));
  });
}
