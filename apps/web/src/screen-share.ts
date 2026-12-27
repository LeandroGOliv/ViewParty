import type { Room } from "livekit-client";

/** Applied by the interface only. Two clicks at the same time may exceed it. */
export const MAX_SCREENS = 2;

const RESOLUTION = { width: 1920, height: 1080, frameRate: 60 };
const MAX_BITRATE = 8_000_000;

export type ShareResult = "started" | "canceled" | "denied" | "failed";

/** Phones cannot, for example. */
export function canShareScreen(): boolean {
  return Boolean(navigator.mediaDevices?.getDisplayMedia);
}

export async function startScreenShare(room: Room): Promise<ShareResult> {
  try {
    await room.localParticipant.setScreenShareEnabled(
      true,
      {
        resolution: RESOLUTION,
        // Games and films: prefer more frames to sharper ones.
        contentHint: "motion",
        surfaceSwitching: "include",
      },
      {
        screenShareEncoding: {
          maxBitrate: MAX_BITRATE,
          maxFramerate: RESOLUTION.frameRate,
        },
        degradationPreference: "maintain-framerate",
        simulcast: false,
      },
    );
    return "started";
  } catch (error) {
    return explain(error);
  }
}

export async function stopScreenShare(room: Room): Promise<void> {
  await room.localParticipant.setScreenShareEnabled(false);
}

async function explain(error: unknown): Promise<ShareResult> {
  const { name, message = "" } = error as Partial<Error>;
  if (name === "AbortError") return "canceled";
  if (name === "NotAllowedError") {
    // Closing the list of screens gives this same error. Only the text, or the
    // permission where the browser tells it, shows that there was no list at all.
    const denied = /system|policy/i.test(message) || (await isCaptureDenied());
    return denied ? "denied" : "canceled";
  }
  console.error(error);
  return "failed";
}

async function isCaptureDenied(): Promise<boolean> {
  try {
    const name = "display-capture" as PermissionName;
    return (await navigator.permissions.query({ name })).state === "denied";
  } catch {
    return false;
  }
}
