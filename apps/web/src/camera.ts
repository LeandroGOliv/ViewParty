import {
  type LocalVideoTrack,
  type Room,
  Track,
  VideoPreset,
} from "livekit-client";
import { capture } from "./capture.ts";
import { recall, remember } from "./storage.ts";

// The camera matters less than the screen, so it spends much less.
const RESOLUTION = { width: 1280, height: 720, frameRate: 30 };
const ENCODING = { maxBitrate: 1_200_000, maxFramerate: 30 };
const SMALLER_VERSIONS = [
  new VideoPreset(320, 180, 150_000, 20),
  new VideoPreset(640, 360, 400_000, 25),
];

export type CameraResult = "started" | "denied" | "missing" | "busy" | "failed";

export type Camera = { id: string; name: string };

/** Browsers hide the cameras outside HTTPS and localhost. */
export function canUseCamera(): boolean {
  return Boolean(navigator.mediaDevices?.getUserMedia);
}

/** Browsers tell the names only after the person allows the camera. */
export async function listCameras(): Promise<Camera[]> {
  if (!canUseCamera()) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return devices
    .filter(({ kind }) => kind === "videoinput")
    .map(({ deviceId, label }, index) => ({
      id: deviceId,
      name: label || `Câmera ${index + 1}`,
    }));
}

export async function startCamera(room: Room): Promise<CameraResult> {
  const saved = recall("camera");
  if (saved) {
    // Not only a preference, or the browser could still take another camera.
    const result = await start(room, { deviceId: { exact: saved } });
    if (result !== "missing") return result;
  }
  return start(room);
}

async function start(
  room: Room,
  choice: { deviceId?: { exact: string } } = {},
): Promise<CameraResult> {
  try {
    const video = {
      facingMode: "user",
      resolution: RESOLUTION,
      ...choice,
    } as const;
    await capture(room, () => room.localParticipant.createTracks({ video }), {
      videoEncoding: ENCODING,
      videoSimulcastLayers: SMALLER_VERSIONS,
      simulcast: true,
    });
    return "started";
  } catch (error) {
    return explain(error);
  }
}

export async function stopCamera(room: Room): Promise<void> {
  const track = findTrack(room);
  // Turning it off in LiveKit only pauses it. This also takes it out of the room.
  if (track) await room.localParticipant.unpublishTrack(track, true);
}

export async function switchCamera(
  room: Room,
  id: string,
): Promise<CameraResult> {
  try {
    await findTrack(room)?.setDeviceId({ exact: id });
    remember("camera", id);
    return "started";
  } catch (error) {
    // The previous camera has already been released, so nothing is being sent.
    await stopCamera(room);
    return explain(error);
  }
}

/** Which side of a phone the camera is on. Webcams usually do not tell. */
export function findCameraSide(room: Room): "front" | "back" | undefined {
  switch (findTrack(room)?.mediaStreamTrack.getSettings().facingMode) {
    case "user":
      return "front";
    case "environment":
      return "back";
    default:
      return undefined;
  }
}

/** Changes to the other side. Phones list many cameras, with names that say little. */
export async function flipCamera(room: Room): Promise<CameraResult> {
  try {
    await findTrack(room)?.restartTrack({
      facingMode: findCameraSide(room) === "back" ? "user" : "environment",
      resolution: RESOLUTION,
    });
    return "started";
  } catch (error) {
    // The previous camera has already been released, so nothing is being sent.
    await stopCamera(room);
    return explain(error);
  }
}

export async function findCurrentCamera(room: Room): Promise<string> {
  return (await findTrack(room)?.getDeviceId(false)) ?? "";
}

function findTrack(room: Room): LocalVideoTrack | undefined {
  return room.localParticipant.getTrackPublication(Track.Source.Camera)
    ?.track as LocalVideoTrack | undefined;
}

function explain(error: unknown): CameraResult {
  console.error(error);
  switch ((error as Partial<Error>).name) {
    case "NotAllowedError":
      return "denied";
    case "NotFoundError":
    case "OverconstrainedError":
      return "missing";
    case "NotReadableError":
      return "busy";
    default:
      return "failed";
  }
}
