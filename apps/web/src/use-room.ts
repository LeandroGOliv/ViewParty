import {
  type Participant,
  type Room,
  RoomEvent,
  Track,
  type TrackPublication,
} from "livekit-client";
import { useEffect, useReducer, useRef, useState } from "react";
import { assignColors } from "./colors.ts";

const PEOPLE_EVENTS = [
  RoomEvent.ParticipantConnected,
  RoomEvent.ParticipantDisconnected,
  RoomEvent.ParticipantNameChanged,
  RoomEvent.Reconnected,
];

const STREAM_EVENTS = [
  RoomEvent.TrackPublished,
  RoomEvent.TrackUnpublished,
  RoomEvent.TrackSubscribed,
  RoomEvent.TrackUnsubscribed,
  RoomEvent.LocalTrackPublished,
  RoomEvent.LocalTrackUnpublished,
  RoomEvent.TrackMuted,
  RoomEvent.TrackUnmuted,
];

const SOUND_EVENTS = [RoomEvent.AudioPlaybackStatusChanged];

export type Person = {
  participant: Participant;
  nickname: string;
  isMe: boolean;
  /** From 1 to 6. */
  color: number;
};

/** Renders again after each of the events, which must be a constant list. */
export function useRoomEvents(room: Room, events: RoomEvent[]): void {
  const [, update] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    for (const event of events) room.on(event, update);
    // Something may have changed between the first render and now.
    update();
    return () => {
      for (const event of events) room.off(event, update);
    };
  }, [room, events]);
}

/** Everyone in the room, in order of arrival. */
export function usePeople(room: Room): Person[] {
  useRoomEvents(room, PEOPLE_EVENTS);
  const colors = useRef<Map<string, number>>(new Map());

  const participants: Participant[] = [
    room.localParticipant,
    ...room.remoteParticipants.values(),
  ].sort(
    // The identity settles a tie in the same way for everyone.
    (one, other) =>
      arrival(one) - arrival(other) || (one.identity < other.identity ? -1 : 1),
  );
  colors.current = assignColors(
    colors.current,
    participants.map(({ identity }) => identity),
  );

  return participants.map((participant) => ({
    participant,
    nickname: participant.name ?? "",
    isMe: participant === room.localParticipant,
    color: colors.current.get(participant.identity) ?? 1,
  }));
}

export type Stream = {
  /** Stays the same if the person stops and starts again. */
  id: string;
  kind: "screen" | "camera";
  person: Person;
  publication: TrackPublication;
  /** Missing while it is on the way. */
  track: Track | undefined;
  hasSound: boolean;
  sound: Track | undefined;
};

/** Everything on air, in the order of its people. */
export function useStreams(room: Room, people: Person[]) {
  useRoomEvents(room, STREAM_EVENTS);

  const screens: Stream[] = [];
  const cameras: Stream[] = [];
  for (const person of people) {
    const find = (source: Track.Source) =>
      person.participant.getTrackPublication(source);

    const screen = find(Track.Source.ScreenShare);
    if (screen) {
      const sound = find(Track.Source.ScreenShareAudio);
      screens.push({
        id: `screen ${person.participant.identity}`,
        kind: "screen",
        person,
        publication: screen,
        track: screen.track,
        hasSound: Boolean(sound),
        sound: sound?.track,
      });
    }

    const camera = find(Track.Source.Camera);
    // LiveKit mutes a camera that stopped by itself, for example when unplugged.
    if (camera && !camera.isMuted) {
      cameras.push({
        id: `camera ${person.participant.identity}`,
        kind: "camera",
        person,
        publication: camera,
        track: camera.track,
        hasSound: false,
        sound: undefined,
      });
    }
  }
  return { screens, cameras };
}

/** Browsers may not play sound before the person clicks on the page. */
export function useSoundBlocked(room: Room): boolean {
  useRoomEvents(room, SOUND_EVENTS);
  return !room.canPlaybackAudio;
}

export function useReconnecting(room: Room): boolean {
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    const start = () => setReconnecting(true);
    const stop = () => setReconnecting(false);
    room.on(RoomEvent.SignalReconnecting, start);
    room.on(RoomEvent.Reconnecting, start);
    room.on(RoomEvent.Reconnected, stop);
    return () => {
      room.off(RoomEvent.SignalReconnecting, start);
      room.off(RoomEvent.Reconnecting, start);
      room.off(RoomEvent.Reconnected, stop);
    };
  }, [room]);

  return reconnecting;
}

/**
 * LiveKit only offers whole seconds, and friends who get a link arrive together. It knows
 * the milliseconds, but keeps them in a protected property.
 */
function arrival(participant: Participant): number {
  // biome-ignore lint/complexity/useLiteralKeys: the way TypeScript allows to read it.
  const exact = participant["participantInfo"]?.joinedAtMs;
  return Number(exact || participant.joinedAt?.getTime() || 0);
}
