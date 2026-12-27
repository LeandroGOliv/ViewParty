import { serve } from "@hono/node-server";
import { getConnInfo } from "@hono/node-server/conninfo";
import { createApp } from "./app.ts";
import {
  readGroupPassword,
  readLiveKitConfig,
  readPort,
  readRoomLimits,
} from "./config.ts";
import { createLiveKit } from "./livekit.ts";

const app = createApp({
  groupPassword: readGroupPassword(process.env),
  rooms: createLiveKit(
    readLiveKitConfig(process.env),
    readRoomLimits(process.env),
  ),
  // The address of the connection. Behind a proxy it is the proxy's: see issue #15.
  getOrigin: (c) => getConnInfo(c).remote.address ?? "unknown",
});

serve({ fetch: app.fetch, port: readPort(process.env) }, ({ port }) => {
  console.log(`Server listening on http://localhost:${port}`);
});
