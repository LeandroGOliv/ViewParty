// A LiveKit room for unit tests: it only keeps state and emits events.
import type { Room, RoomEvent } from "livekit-client";
import { vi } from "vitest";

type Listener = (...args: unknown[]) => void;

export function createFakeRoom(nickname = "Ana") {
  const listeners = new Map<string, Set<Listener>>();
  const remoteParticipants = new Map<string, object>();

  const room = {
    localParticipant: { identity: "me", name: nickname, joinedAt: new Date(1) },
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
  };

  return {
    room: room as unknown as Room,
    disconnect: room.disconnect,
    emit(event: RoomEvent, ...args: unknown[]) {
      for (const listener of listeners.get(event) ?? []) listener(...args);
    },
    add(identity: string, name: string, joinedAt = 2) {
      remoteParticipants.set(identity, {
        identity,
        name,
        joinedAt: new Date(joinedAt),
      });
    },
    remove(identity: string) {
      remoteParticipants.delete(identity);
    },
  };
}
