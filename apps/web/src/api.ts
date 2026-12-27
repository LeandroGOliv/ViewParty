import type { AppType } from "@viewparty/server";
import { hc } from "hono/client";

const TIMEOUT_MS = 10_000;

const api = hc<AppType>("/");

export type CreateRoomResult =
  | { status: "created"; code: string }
  | { status: "wrong_password" }
  | { status: "too_many_attempts"; minutes: number }
  | { status: "unavailable" };

export async function createRoom(password: string): Promise<CreateRoomResult> {
  try {
    const response = await api.api.rooms.$post(
      { json: { password } },
      { init: { signal: AbortSignal.timeout(TIMEOUT_MS) } },
    );

    switch (response.status) {
      case 201:
        return { status: "created", code: (await response.json()).code };
      case 401:
        return { status: "wrong_password" };
      case 429: {
        const { retryAfterSeconds } = await response.json();
        return {
          status: "too_many_attempts",
          minutes: Math.ceil(retryAfterSeconds / 60),
        };
      }
      default:
        return { status: "unavailable" };
    }
  } catch {
    return { status: "unavailable" };
  }
}
