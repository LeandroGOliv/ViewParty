import { isBrowserSupported, Room } from "livekit-client";
import { checkRoom, type Refusal, requestAccess } from "./api.ts";

export type EnterResult =
  | { status: "entered"; room: Room; closesAt: number }
  | Refusal
  | { status: "unsupported" };

export async function enterRoom(
  code: string,
  nickname: string,
  seat: string,
  password?: string,
): Promise<EnterResult> {
  if (!isBrowserSupported()) return { status: "unsupported" };

  const access = await requestAccess(code, nickname, seat, password);
  if (access.status !== "allowed") return access;
  const closesAt = Date.now() + access.closesInSeconds * 1000;

  const room = new Room({
    // Asks for the version that fits the size of each video on this screen, and stops
    // sending the versions that nobody asked for.
    adaptiveStream: { pixelDensity: "screen" },
    dynacast: true,
  });
  try {
    await room.connect(access.url, access.token);
    return { status: "entered", room, closesAt };
  } catch (error) {
    console.error(error);
    return { status: await findReason(code) };
  }
}

// LiveKit also refuses who arrives late for the last seat, but the browser hides its
// answer. The server knows whether the room is full or gone.
async function findReason(code: string) {
  const room = await checkRoom(code);
  if (room.status === "open") return room.full ? "full" : "unavailable";
  return room.status;
}
