import { serve } from "@hono/node-server";
import { getConnInfo } from "@hono/node-server/conninfo";
import { createApp } from "./app.ts";
import {
  readBehindProxy,
  readGroupPassword,
  readLiveKitConfig,
  readPort,
  readRoomLimits,
} from "./config.ts";
import { createLiveKit } from "./livekit.ts";
import { findOrigin } from "./origin.ts";
import { addSite } from "./site.ts";

const behindProxy = readBehindProxy(process.env);
const CLOSE_OLD_ROOMS_MS = 10_000;
// The built web app. Only in production.
const webFolder = process.env.WEB_FOLDER;

const livekit = readLiveKitConfig(process.env);
const rooms = createLiveKit(livekit, readRoomLimits(process.env));

const api = createApp({
  groupPassword: readGroupPassword(process.env),
  rooms,
  getOrigin: (c) =>
    findOrigin(
      getConnInfo(c).remote.address,
      c.req.header("X-Forwarded-For"),
      behindProxy,
    ),
});

const app = webFolder ? addSite(api, webFolder, livekit.url) : api;

setInterval(() => {
  rooms.closeOldRooms().catch((error: unknown) => {
    // Only the message, as in app.ts. It tries again soon.
    const message = error instanceof Error ? error.message : "unknown error";
    console.error("Could not close old rooms:", message);
  });
}, CLOSE_OLD_ROOMS_MS);

serve({ fetch: app.fetch, port: readPort(process.env) }, ({ port }) => {
  console.log(`Server listening on http://localhost:${port}`);
});
