import {
  AccessToken,
  RoomServiceClient,
  TrackSource,
} from "livekit-server-sdk";
import type { Rooms } from "./app.ts";
import type { LiveKitConfig, RoomLimits } from "./config.ts";

// Only for joining. LiveKit renews the token of who is connected.
const TOKEN_TTL_SECONDS = 5 * 60;

export function createLiveKit(
  { url, apiKey, apiSecret }: LiveKitConfig,
  { maxParticipants, expirySeconds }: RoomLimits,
): Rooms {
  // Browsers use the WebSocket address. The administration API is on the same
  // host and port, over HTTP.
  const rooms = new RoomServiceClient(
    url.replace(/^ws/, "http"),
    apiKey,
    apiSecret,
  );

  return {
    async createRoom(code) {
      await rooms.createRoom({
        name: code,
        maxParticipants,
        // Nobody joined, and everybody left.
        emptyTimeout: expirySeconds,
        departureTimeout: expirySeconds,
      });
    },

    async getRoom(code) {
      const [room] = await rooms.listRooms([code]);
      if (!room) return null;

      // The count in the room itself is updated with some delay.
      const participants = await rooms.listParticipants(code);
      return {
        identities: participants.map(({ identity }) => identity),
        maxParticipants: room.maxParticipants,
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
        room: code,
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
  };
}
