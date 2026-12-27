import type { Room } from "livekit-client";
import { afterEach, expect, it, vi } from "vitest";
import {
  canCaptureSound,
  canShareScreen,
  startScreenShare,
} from "./screen-share.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup(start: () => Promise<unknown>, permission?: string) {
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("navigator", {
    permissions: {
      query: async () => {
        if (!permission) throw new TypeError("unknown permission");
        return { state: permission };
      },
    },
  });
  const setScreenShareEnabled = vi.fn(start);
  const room = { localParticipant: { setScreenShareEnabled } };
  return { room: room as unknown as Room, setScreenShareEnabled };
}

it.each([
  ["1080p60", { width: 1920, height: 1080, frameRate: 60 }, 8_000_000],
  ["1080p30", { width: 1920, height: 1080, frameRate: 30 }, 5_000_000],
  ["720p30", { width: 1280, height: 720, frameRate: 30 }, 2_000_000],
] as const)(
  "captures movement at %s",
  async (quality, resolution, maxBitrate) => {
    const { room, setScreenShareEnabled } = setup(async () => {});

    expect(await startScreenShare(room, quality)).toBe("started");
    expect(setScreenShareEnabled).toHaveBeenCalledExactlyOnceWith(
      true,
      expect.objectContaining({
        contentHint: "motion",
        resolution,
      }),
      expect.objectContaining({
        // See docs/adr/0011-screen-codec.md.
        videoCodec: "h264",
        degradationPreference: "maintain-framerate",
        screenShareEncoding: {
          maxBitrate,
          maxFramerate: resolution.frameRate,
          // Above the cameras, which use the lowest one.
          priority: "medium",
        },
        simulcast: true,
        screenShareSimulcastLayers: [
          // LiveKit does not use the other codec for who needs it when there are two
          // versions in total: https://github.com/livekit/livekit/pull/5340
          expect.objectContaining({ width: 320, height: 180 }),
          expect.objectContaining({ width: 640, height: 360 }),
        ],
      }),
    );
  },
);

it("captures the sound as music, not as voice", async () => {
  const { room, setScreenShareEnabled } = setup(async () => {});

  await startScreenShare(room, "1080p60");

  expect(setScreenShareEnabled).toHaveBeenCalledExactlyOnceWith(
    true,
    expect.objectContaining({
      audio: {
        autoGainControl: false,
        channelCount: 2,
        echoCancellation: false,
        noiseSuppression: false,
        // What the app itself plays would come back to who is streaming it.
        restrictOwnAudio: true,
      },
      systemAudio: "include",
    }),
    expect.objectContaining({
      audioPreset: { maxBitrate: 128_000 },
      dtx: false,
      forceStereo: true,
    }),
  );
});

it.each([
  ["Chrome/161.0.0.0 Safari/537.36", true],
  ["Chrome/161.0.0.0 Safari/537.36 Edg/161.0.0.0", true],
  ["Gecko/20100101 Firefox/150.0", false],
  ["Version/26.0 Safari/605.1.15", false],
])("knows whether %s captures sound", (userAgent, expected) => {
  vi.stubGlobal("navigator", { userAgent });
  expect(canCaptureSound()).toBe(expected);
});

const refuse = (name: string, message: string) => async () => {
  throw new DOMException(message, name);
};

// Browsers use the same error for a canceled choice and for a missing permission.
it.each([
  ["NotAllowedError", "Permission denied", undefined, "canceled"],
  ["NotAllowedError", "Permission denied by user", "prompt", "canceled"],
  ["AbortError", "", undefined, "canceled"],
  ["NotAllowedError", "Permission denied by system", undefined, "denied"],
  ["NotAllowedError", "Permission denied", "denied", "denied"],
  ["NotReadableError", "Could not start video source", undefined, "failed"],
  ["Error", "publishing timed out", undefined, "failed"],
])(
  "understands %s (%s), permission %s",
  async (name, message, permission, result) => {
    const { room } = setup(refuse(name, message), permission);

    expect(await startScreenShare(room, "1080p60")).toBe(result);
  },
);

it("knows whether the browser can capture a screen", () => {
  vi.stubGlobal("navigator", { mediaDevices: { getDisplayMedia() {} } });
  expect(canShareScreen()).toBe(true);

  vi.stubGlobal("navigator", { mediaDevices: {} });
  expect(canShareScreen()).toBe(false);

  vi.stubGlobal("navigator", {});
  expect(canShareScreen()).toBe(false);
});

it("sends the codec that is being measured, if any", async () => {
  const { room, setScreenShareEnabled } = setup(async () => {});
  const codec = () => setScreenShareEnabled.mock.lastCall?.at(2);
  vi.stubGlobal("localStorage", { getItem: () => "vp9" });
  await startScreenShare(room, "1080p60");
  expect(codec()).toMatchObject({ videoCodec: "vp9" });

  vi.stubGlobal("localStorage", { getItem: () => "something else" });
  await startScreenShare(room, "1080p60");
  expect(codec()).not.toMatchObject({ videoCodec: "something else" });
});
