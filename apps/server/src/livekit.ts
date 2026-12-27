import { AccessToken, RoomServiceClient } from "livekit-server-sdk";
import type { LiveKitConfig } from "./config.ts";

export function createLiveKit({ url, apiKey, apiSecret }: LiveKitConfig) {
  // Browsers use the WebSocket address. The administration API is on the same
  // host and port, over HTTP.
  const rooms = new RoomServiceClient(
    url.replace(/^ws/, "http"),
    apiKey,
    apiSecret,
  );

  return {
    async createRoom(code: string): Promise<void> {
      await rooms.createRoom({ name: code });
    },

    async roomExists(code: string): Promise<boolean> {
      return (await rooms.listRooms([code])).length > 0;
    },

    /** Issues a token to join one room. Identities are unique within a room. */
    async createToken(code: string, identity: string): Promise<string> {
      const token = new AccessToken(apiKey, apiSecret, { identity });
      token.addGrant({ roomJoin: true, room: code });
      return token.toJwt();
    },
  };
}
