import {
  AccessToken,
  type Room,
  RoomServiceClient,
  TrackSource,
} from "livekit-server-sdk";
import type { Rooms } from "./app.ts";
import type { LiveKitConfig, RoomLimits } from "./config.ts";
import { hash } from "./hash.ts";

// Only for joining. LiveKit renews the token of who is connected.
const TOKEN_TTL_SECONDS = 5 * 60;

/**
 * What LiveKit calls a room. It writes the names in its logs, and the code is all that is
 * needed to join, so it never gets to know the code.
 */
const nameOf = (code: string) => hash(`room:${code}`);

/** What the server writes on a room when it creates it. Everyone in the room can read it. */
type Notes = { passwordHash: string | null; maxSeconds: number };

const readNotes = (room: Room): Notes => JSON.parse(room.metadata);

const closingTimeOf = (room: Room): number =>
  (Number(room.creationTime) + readNotes(room).maxSeconds) * 1000;

export function createLiveKit(
  { url, apiUrl, apiKey, apiSecret }: LiveKitConfig,
  { maxParticipants, expirySeconds, maxSeconds }: RoomLimits,
) {
  // The administration API is on the same host and port as the WebSocket, over HTTP.
  const rooms = new RoomServiceClient(
    apiUrl.replace(/^ws/, "http"),
    apiKey,
    apiSecret,
  );

  return {
    /** LiveKit has no limit for a room with people. Leaves no room without one. */
    async closeOldRooms() {
      const old = (await rooms.listRooms()).filter(
        (room) => room.metadata && closingTimeOf(room) <= Date.now(),
      );
      await Promise.all(old.map(({ name }) => rooms.deleteRoom(name)));
    },

    async createRoom(code, passwordHash) {
      await rooms.createRoom({
        name: await nameOf(code),
        maxParticipants,
        metadata: JSON.stringify({ passwordHash, maxSeconds } satisfies Notes),
        // Nobody joined, and everybody left.
        emptyTimeout: expirySeconds,
        departureTimeout: expirySeconds,
      });
    },

    async getRoom(code) {
      const name = await nameOf(code);
      const [room] = await rooms.listRooms([name]);
      if (!room) return null;

      // The count in the room itself is updated with some delay.
      const participants = await rooms.listParticipants(name);
      return {
        identities: participants.map(({ identity }) => identity),
        maxParticipants: room.maxParticipants,
        passwordHash: readNotes(room).passwordHash,
        closesAt: closingTimeOf(room),
      };
    },

    /** Lets one person join one room. Identities are unique within a room. */
    async createAccess(code, { identity, nickname }) {
      const token = new AccessToken(apiKey, apiSecret, {
        identity,
        name: nickname,
        ttl: TOKEN_TTL_SECONDS,
      });
      token.addGrant({
        roomJoin: true,
        room: await nameOf(code),
        canPublishData: false,
        // There is no voice chat, so not even a modified page can open a microphone.
        canPublishSources: [
          TrackSource.CAMERA,
          TrackSource.SCREEN_SHARE,
          TrackSource.SCREEN_SHARE_AUDIO,
        ],
      });
      return { url, token: await token.toJwt() };
    },
  } satisfies Rooms & { closeOldRooms(): Promise<void> };
}
