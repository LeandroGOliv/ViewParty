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
        { rid: "q", active: true, maxBitrate: 1, scaleResolutionDownBy: 6 },
        { rid: "h", active: true, maxBitrate: 2, scaleResolutionDownBy: 3 },
        { rid: "f", active: false, maxBitrate: 3, scaleResolutionDownBy: 1 },
      ],
    }),
    setParameters: vi.fn(async (_parameters: unknown) => {}),
  };
  const simulcastCodecs = new Map<string, object>();
  const publication = {
    track: { mediaStreamTrack, sender, simulcastCodecs },
    options: {
      simulcast: true,
      screenShareEncoding: { maxBitrate: 9, priority: "medium" },
    },
  };
  const room = {
    localParticipant: { getTrackPublication: () => publication },
  } as unknown as Room;
  return { mediaStreamTrack, sender, simulcastCodecs, publication, room };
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
      // The smaller ones keep their 180 and 360 lines. What nobody watches stays off.
      { rid: "q", active: true, maxBitrate: 1, scaleResolutionDownBy: 4 },
      { rid: "h", active: true, maxBitrate: 2, scaleResolutionDownBy: 2 },
      {
        rid: "f",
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

it("also changes the codec for who cannot watch the main one", async () => {
  const { room, simulcastCodecs } = setup(1080);
  const { sender } = setup(1080);
  simulcastCodecs.set("vp8", { sender });

  await changeQuality(room, "1080p30");
  expect(sender.setParameters).toHaveBeenCalledOnce();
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
