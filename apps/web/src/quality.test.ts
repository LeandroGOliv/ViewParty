import type { Room } from "livekit-client";
import { afterEach, expect, it, vi } from "vitest";
import {
  changeQuality,
  QUALITIES,
  recallQuality,
  rememberQuality,
} from "./quality.ts";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it("offers three qualities", () => {
  expect(
    Object.values(QUALITIES).map(({ height, frameRate, maxBitrate }) => [
      height,
      frameRate,
      maxBitrate,
    ]),
  ).toEqual([
    [1080, 60, 8_000_000],
    [1080, 30, 5_000_000],
    [720, 30, 2_000_000],
  ]);
});

it("starts with the best quality and remembers the last choice", () => {
  expect(recallQuality()).toBe("1080p60");

  rememberQuality("720p30");
  expect(recallQuality()).toBe("720p30");

  localStorage.setItem("viewparty:quality", "8k");
  expect(recallQuality()).toBe("1080p60");
});

function setup(height: number) {
  const mediaStreamTrack = {
    applyConstraints: vi.fn(async () => {}),
    getSettings: () => ({ height }),
  };
  const sender = {
    getParameters: () => ({
      encodings: [
        { rid: "q", active: true, maxBitrate: 1, scaleResolutionDownBy: 3 },
        { rid: "h", active: false, maxBitrate: 2, scaleResolutionDownBy: 1 },
      ],
    }),
    setParameters: vi.fn(async (_parameters: unknown) => {}),
  };
  const publication = {
    track: { mediaStreamTrack, sender },
    options: {
      simulcast: true,
      screenShareEncoding: { maxBitrate: 9, priority: "medium" },
    },
  };
  const room = {
    localParticipant: { getTrackPublication: () => publication },
  } as unknown as Room;
  return { mediaStreamTrack, sender, publication, room };
}

it("changes what is being sent, without a new capture", async () => {
  const { mediaStreamTrack, publication, room, sender } = setup(720);

  await changeQuality(room, "720p30");

  expect(mediaStreamTrack.applyConstraints).toHaveBeenCalledWith({
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30 },
  });
  expect(sender.setParameters).toHaveBeenCalledExactlyOnceWith({
    encodings: [
      // The small version keeps its 360 lines. What nobody watches stays off.
      { rid: "q", active: true, maxBitrate: 1, scaleResolutionDownBy: 2 },
      {
        rid: "h",
        active: false,
        maxBitrate: 2_000_000,
        maxFramerate: 30,
        scaleResolutionDownBy: 1,
      },
    ],
  });
  // LiveKit publishes again with these after losing the connection.
  expect(publication.options).toEqual({
    simulcast: true,
    screenShareEncoding: {
      maxBitrate: 2_000_000,
      maxFramerate: 30,
      priority: "medium",
    },
  });
});

it("tries again when LiveKit changes the sender at the same time", async () => {
  const { room, sender } = setup(1080);
  sender.setParameters.mockRejectedValueOnce(
    new DOMException("stale", "InvalidStateError"),
  );

  await changeQuality(room, "1080p30");
  expect(sender.setParameters).toHaveBeenCalledTimes(2);
});

it("does nothing when the screen has just ended", async () => {
  const room = {
    localParticipant: { getTrackPublication: () => undefined },
  } as unknown as Room;

  await expect(changeQuality(room, "1080p30")).resolves.toBeUndefined();
});
