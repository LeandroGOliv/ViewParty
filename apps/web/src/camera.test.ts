import type { Room } from "livekit-client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  canUseCamera,
  findCameraSide,
  flipCamera,
  listCameras,
  startCamera,
  stopCamera,
  switchCamera,
} from "./camera.ts";
import { recall, remember } from "./storage.ts";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function setup() {
  const settings: MediaTrackSettings = {};
  const track = {
    setDeviceId: vi.fn(async (_id: unknown) => true),
    restartTrack: vi.fn(async (_options: unknown) => {}),
    mediaStreamTrack: { getSettings: () => settings },
  };
  const participant = {
    createTracks: vi.fn(async (_options: unknown) => [{ stop() {} }]),
    publishTrack: vi.fn(async (..._options: unknown[]) => {}),
    getTrackPublication: vi.fn(() => ({ track })),
    unpublishTrack: vi.fn(async () => {}),
  };
  const room = {
    localParticipant: participant,
    on() {},
    off() {},
  } as unknown as Room;
  return { room, settings, track, ...participant };
}

it("sends a modest image, with smaller versions", async () => {
  const { room, createTracks, publishTrack } = setup();

  expect(await startCamera(room)).toBe("started");
  expect(createTracks).toHaveBeenCalledExactlyOnceWith({
    video: {
      // The one that shows the person, on a phone.
      facingMode: "user",
      resolution: { width: 1280, height: 720, frameRate: 30 },
    },
  });
  expect(publishTrack).toHaveBeenCalledExactlyOnceWith(
    expect.anything(),
    expect.objectContaining({
      simulcast: true,
      videoEncoding: { maxBitrate: 1_200_000, maxFramerate: 30 },
      videoSimulcastLayers: [
        expect.objectContaining({ height: 180 }),
        expect.objectContaining({ height: 360 }),
      ],
    }),
  );
});

it("uses the camera of the last time", async () => {
  remember("camera", "usb");
  const { room, createTracks } = setup();

  expect(await startCamera(room)).toBe("started");
  expect(createTracks).toHaveBeenCalledOnce();
  expect(createTracks.mock.calls[0]?.[0]).toMatchObject({
    video: { deviceId: { exact: "usb" } },
  });
});

it("uses any camera when the one of the last time is gone", async () => {
  remember("camera", "usb");
  const { room, createTracks } = setup();
  createTracks.mockRejectedValueOnce(
    new DOMException("", "OverconstrainedError"),
  );

  expect(await startCamera(room)).toBe("started");
  expect(createTracks).toHaveBeenCalledTimes(2);
  expect(createTracks.mock.calls[1]?.[0]).not.toHaveProperty("video.deviceId");
});

it.each([
  ["NotAllowedError", "denied"],
  ["NotFoundError", "missing"],
  ["OverconstrainedError", "missing"],
  ["NotReadableError", "busy"],
  ["Error", "failed"],
])("understands %s", async (name, result) => {
  const { room, createTracks, track } = setup();
  createTracks.mockRejectedValue(new DOMException("", name));
  track.setDeviceId.mockRejectedValue(new DOMException("", name));

  expect(await startCamera(room)).toBe(result);
  expect(await switchCamera(room, "usb")).toBe(result);
  expect(recall("camera")).toBeNull();
});

it("stops sending and lets the camera go", async () => {
  const { room, track, unpublishTrack } = setup();

  await stopCamera(room);
  expect(unpublishTrack).toHaveBeenCalledExactlyOnceWith(track, true);
});

it("changes the camera on air and remembers it", async () => {
  const { room, track } = setup();

  expect(await switchCamera(room, "usb")).toBe("started");
  expect(track.setDeviceId).toHaveBeenCalledExactlyOnceWith({ exact: "usb" });
  expect(recall("camera")).toBe("usb");
});

it("lists only cameras, with a name for each", async () => {
  vi.stubGlobal("navigator", {
    mediaDevices: {
      getUserMedia() {},
      enumerateDevices: async () => [
        { kind: "audioinput", deviceId: "mic", label: "Mic" },
        { kind: "videoinput", deviceId: "a", label: "Integrada" },
        { kind: "videoinput", deviceId: "b", label: "" },
      ],
    },
  });

  expect(canUseCamera()).toBe(true);
  expect(await listCameras()).toEqual([
    { id: "a", name: "Integrada" },
    { id: "b", name: "Câmera 2" },
  ]);
});

it("knows that there is no camera access outside HTTPS", async () => {
  vi.stubGlobal("navigator", {});

  expect(canUseCamera()).toBe(false);
  expect(await listCameras()).toEqual([]);
});

it("goes from the front camera of a phone to the back one, and back", async () => {
  const { room, settings, track } = setup();
  expect(findCameraSide(room)).toBeUndefined();

  settings.facingMode = "user";
  expect(findCameraSide(room)).toBe("front");
  expect(await flipCamera(room)).toBe("started");
  expect(track.restartTrack).toHaveBeenLastCalledWith({
    facingMode: "environment",
    resolution: { width: 1280, height: 720, frameRate: 30 },
  });

  settings.facingMode = "environment";
  expect(findCameraSide(room)).toBe("back");
  await flipCamera(room);
  expect(track.restartTrack).toHaveBeenLastCalledWith(
    expect.objectContaining({ facingMode: "user" }),
  );
});

it("turns the camera off when it cannot be flipped", async () => {
  const { room, track, unpublishTrack } = setup();
  track.restartTrack.mockRejectedValue(
    new DOMException("", "NotReadableError"),
  );

  expect(await flipCamera(room)).toBe("busy");
  expect(unpublishTrack).toHaveBeenCalledOnce();
});
