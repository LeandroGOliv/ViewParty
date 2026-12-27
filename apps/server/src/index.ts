import { serve } from "@hono/node-server";
import { app } from "./app.ts";
import { readPort } from "./config.ts";

serve({ fetch: app.fetch, port: readPort(process.env) }, ({ port }) => {
  console.log(`Server listening on http://localhost:${port}`);
});
