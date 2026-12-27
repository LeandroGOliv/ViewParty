import { AudioPresets, type Room } from "livekit-client";

/** Applied by the interface only. Two clicks at the same time may exceed it. */
export const MAX_SCREENS = 2;

const RESOLUTION = { width: 1920, height: 1080, frameRate: 60 };
const MAX_BITRATE = 8_000_000;

// Browsers prepare sound for voice calls by default, which ruins music and games.
const SOUND = {
  autoGainControl: false,
  channelCount: 2,
  echoCancellation: false,
  noiseSuppression: false,
  // Leaves out what this page plays: the streams of the others would go back to them.
  restrictOwnAudio: true,
};

export type ShareResult = "started" | "canceled" | "denied" | "failed";

/** Phones cannot, for example. */
export function canShareScreen(): boolean {
  return Boolean(navigator.mediaDevices?.getDisplayMedia);
}

/** Only Chrome, Edge and similar ones do. There is no way to ask the browser. */
export function canCaptureSound(): boolean {
  return /\bChrom(e|ium)\//.test(navigator.userAgent);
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
        audio: SOUND,
        systemAudio: "include",
      },
      {
        screenShareEncoding: {
          maxBitrate: MAX_BITRATE,
          maxFramerate: RESOLUTION.frameRate,
        },
        degradationPreference: "maintain-framerate",
        simulcast: false,
        audioPreset: AudioPresets.musicHighQualityStereo,
        forceStereo: true,
        // It saves data by cutting the quiet parts, which music has.
        dtx: false,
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
