// A LiveKit room for unit tests: it only keeps state and emits events.
import {
  type Room,
  type RoomEvent,
  type Track,
  VideoQuality,
} from "livekit-client";
import { vi } from "vitest";

type Listener = (...args: unknown[]) => void;

function createParticipant(identity: string, name: string, joinedAt: number) {
  const publications = new Map<string, object>();
  return {
    identity,
    name,
    // As in LiveKit, whose public time has whole seconds only.
    joinedAt: new Date(Math.floor(joinedAt / 1000) * 1000),
    participantInfo: { joinedAtMs: BigInt(joinedAt) },
    publications,
    getTrackPublication: (source: string) => publications.get(source),
  };
}

export type FakeTrack = ReturnType<typeof createFakeTrack>;

export function createFakeTrack() {
  return {
    attach: vi.fn(),
    detach: vi.fn(),
    getRTCStatsReport: vi.fn(async (): Promise<unknown> => undefined),
  };
}

export function createFakeRoom(nickname = "Ana") {
  const listeners = new Map<string, Set<Listener>>();
  const me = createParticipant("me", nickname, 1);
  const remoteParticipants = new Map<string, typeof me>();

  const room = {
    localParticipant: me,
    remoteParticipants,
    on(event: string, listener: Listener) {
      listeners.set(event, (listeners.get(event) ?? new Set()).add(listener));
      return room;
    },
    off(event: string, listener: Listener) {
      listeners.get(event)?.delete(listener);
      return room;
    },
    disconnect: vi.fn(async () => {}),
    canPlaybackAudio: true,
    startAudio: vi.fn(async () => {}),
  };

  return {
    room: room as unknown as Room,
    disconnect: room.disconnect,
    startAudio: room.startAudio,
    allowSound(allowed: boolean) {
      room.canPlaybackAudio = allowed;
    },
    emit(event: RoomEvent, ...args: unknown[]) {
      for (const listener of listeners.get(event) ?? []) listener(...args);
    },
    add(identity: string, name: string, joinedAt = 2) {
      remoteParticipants.set(
        identity,
        createParticipant(identity, name, joinedAt),
      );
    },
    /** Publishes a track. Returns how to end it. */
    publish(
      identity: string,
      source: Track.Source,
      track = createFakeTrack(),
      isMuted = false,
    ) {
      const participant =
        identity === "me" ? me : remoteParticipants.get(identity);
      // As in LiveKit, each of the two requests cancels the other.
      let asked: "any" | "medium" | "small" = "any";
      participant?.publications.set(source, {
        track,
        isMuted,
        setVideoQuality: (quality: VideoQuality) => {
          if (quality === VideoQuality.LOW) asked = "small";
          else if (quality === VideoQuality.MEDIUM) asked = "medium";
          else throw new Error("not a version");
        },
        setVideoDimensions: () => {
          asked = "any";
        },
      });
      return Object.assign(() => participant?.publications.delete(source), {
        askedSize: () => asked,
      });
    },
    remove(identity: string) {
      remoteParticipants.delete(identity);
    },
  };
}
