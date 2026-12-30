import {
  ConnectionState,
  type LocalTrack,
  type Room,
  RoomEvent,
} from "livekit-client";
import { expect, it, vi } from "vitest";
import { capture } from "./capture.ts";

function setup(state = ConnectionState.Connected) {
  const listeners = new Set<() => void>();
  const publishTrack = vi.fn(async (..._options: unknown[]) => {});
  const room = {
    state,
    localParticipant: { publishTrack },
    on: (event: string, listener: () => void) =>
      event === RoomEvent.Disconnected && listeners.add(listener),
    off: (_event: string, listener: () => void) => listeners.delete(listener),
  };
  const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
  return {
    room: room as unknown as Room,
    publishTrack,
    tracks,
    ask: async () => tracks as unknown as LocalTrack[],
    disconnect: () => {
      for (const listener of listeners) listener();
    },
  };
}

it("sends everything that was captured, and leaves it on", async () => {
  const { room, ask, tracks, publishTrack, disconnect } = setup();

  await capture(room, ask, { simulcast: true });

  for (const track of tracks) {
    expect(publishTrack).toHaveBeenCalledWith(track, { simulcast: true });
  }
  // From here on it is LiveKit that stops them.
  disconnect();
  for (const track of tracks) expect(track.stop).not.toHaveBeenCalled();
});

it("stops what was allowed only after leaving the room", async () => {
  const { room, ask, tracks, publishTrack } = setup(
    ConnectionState.Disconnected,
  );

  await capture(room, ask, {});

  expect(publishTrack).not.toHaveBeenCalled();
  for (const track of tracks) expect(track.stop).toHaveBeenCalled();
});

it("stops when the room ends before everything is sent", async () => {
  const { room, ask, tracks, publishTrack, disconnect } = setup();
  publishTrack.mockReturnValue(new Promise(() => {}));

  capture(room, ask, {});
  await vi.waitFor(() => expect(publishTrack).toHaveBeenCalled());
  disconnect();

  for (const track of tracks) expect(track.stop).toHaveBeenCalled();
});

it("stops everything when one part cannot be sent", async () => {
  const { room, ask, tracks, publishTrack } = setup();
  publishTrack.mockRejectedValueOnce(new Error("refused"));

  await expect(capture(room, ask, {})).rejects.toThrow("refused");

  for (const track of tracks) expect(track.stop).toHaveBeenCalled();
});
