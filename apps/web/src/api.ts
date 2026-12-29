import type { AppType } from "@viewparty/server";
import { hc } from "hono/client";

const TIMEOUT_MS = 10_000;

const api = hc<AppType>("/");

const withTimeout = () => ({
  init: { signal: AbortSignal.timeout(TIMEOUT_MS) },
});

export type CreateRoomResult =
  | { status: "created"; code: string }
  | { status: "wrong_password" }
  | { status: "too_many_attempts"; minutes: number }
  | { status: "unavailable" };

export async function createRoom(
  password: string,
  roomPassword = "",
): Promise<CreateRoomResult> {
  try {
    const response = await api.api.rooms.$post(
      { json: { password, roomPassword } },
      withTimeout(),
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

export type CheckRoomResult =
  | { status: "open"; participants: number; full: boolean; locked: boolean }
  | { status: "gone" }
  | { status: "unavailable" };

export async function checkRoom(code: string): Promise<CheckRoomResult> {
  try {
    const response = await api.api.rooms[":code"].$get(
      { param: { code } },
      withTimeout(),
    );
    if (response.status === 404) return { status: "gone" };
    if (response.status !== 200) return { status: "unavailable" };
    return { status: "open", ...(await response.json()) };
  } catch {
    return { status: "unavailable" };
  }
}

export type Refusal = {
  status:
    | "full"
    | "gone"
    | "invalid_nickname"
    | "password_required"
    | "wrong_password"
    | "too_many_attempts"
    | "unavailable";
};
export type AccessResult =
  | { status: "allowed"; url: string; token: string; closesInSeconds: number }
  | Refusal;

export async function requestAccess(
  code: string,
  nickname: string,
  seat: string,
  password = "",
): Promise<AccessResult> {
  try {
    const response = await api.api.rooms[":code"].participants.$post(
      { param: { code }, json: { nickname, seat, password } },
      withTimeout(),
    );

    switch (response.status) {
      case 200:
        return { status: "allowed", ...(await response.json()) };
      case 400:
        return { status: "invalid_nickname" };
      case 401:
        return { status: (await response.json()).error };
      case 404:
        return { status: "gone" };
      case 409:
        return { status: "full" };
      case 429:
        return { status: "too_many_attempts" };
      default:
        return { status: "unavailable" };
    }
  } catch {
    return { status: "unavailable" };
  }
}
