import { type LocalVideoTrack, type Room, Track } from "livekit-client";
import { recall, remember } from "./storage.ts";

export const QUALITIES = {
  "1080p60": {
    width: 1920,
    height: 1080,
    frameRate: 60,
    maxBitrate: 8_000_000,
  },
  "1080p30": {
    width: 1920,
    height: 1080,
    frameRate: 30,
    maxBitrate: 5_000_000,
  },
  "720p30": { width: 1280, height: 720, frameRate: 30, maxBitrate: 2_000_000 },
} as const;

export type Quality = keyof typeof QUALITIES;

const DEFAULT_QUALITY: Quality = "1080p60";

/** Sent together with the main version, for slow connections and small windows. */
export const SMALL_VERSION = {
  width: 640,
  height: 360,
  frameRate: 30,
  maxBitrate: 600_000,
};

const ATTEMPTS = 3;

export function recallQuality(): Quality {
  const saved = recall("quality") ?? "";
  return Object.hasOwn(QUALITIES, saved) ? (saved as Quality) : DEFAULT_QUALITY;
}

export function rememberQuality(quality: Quality): void {
  remember("quality", quality);
}

/**
 * Changes the quality of the screen on air. It adjusts what is being sent instead of
 * publishing again, so nobody stops watching.
 */
export async function changeQuality(
  room: Room,
  quality: Quality,
): Promise<void> {
  const publication = room.localParticipant.getTrackPublication(
    Track.Source.ScreenShare,
  );
  const track = publication?.track as LocalVideoTrack | undefined;
  if (!publication || !track) return;

  const { width, height, frameRate, maxBitrate } = QUALITIES[quality];
  const encoding = { maxBitrate, maxFramerate: frameRate };
  const { screenShareEncoding } = publication.options ?? {};
  // LiveKit publishes again with these after losing the connection.
  publication.options = {
    ...publication.options,
    screenShareEncoding: { ...screenShareEncoding, ...encoding },
  };

  await track.mediaStreamTrack.applyConstraints({
    width: { ideal: width },
    height: { ideal: height },
    frameRate: { ideal: frameRate },
  });
  const captured = track.mediaStreamTrack.getSettings().height ?? height;

  for (let attempt = 1; ; attempt++) {
    const { sender } = track;
    if (!sender) return;
    const parameters = sender.getParameters();
    parameters.encodings.forEach((version, index, { length }) => {
      if (index === length - 1) Object.assign(version, encoding);
      else {
        version.scaleResolutionDownBy = Math.max(
          1,
          captured / SMALL_VERSION.height,
        );
      }
    });
    try {
      await sender.setParameters(parameters);
      return;
    } catch (error) {
      // LiveKit turns versions on and off with these same parameters, and the browser
      // refuses the change of who read them first.
      if (attempt === ATTEMPTS) throw error;
    }
  }
}
