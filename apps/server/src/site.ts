import { join } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { type Env, Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";

/**
 * Delivers the built web app next to the API. In development Vite does it.
 */
export function addSite<E extends Env>(api: Hono<E>, folder: string) {
  const page = serveStatic({ path: join(folder, "index.html") });

  return new Hono<E>()
    .use(
      secureHeaders({
        // The address of a room is all that is needed to join it.
        referrerPolicy: "no-referrer",
        xFrameOptions: "DENY",
      }),
    )
    .use(async (c, next) => {
      await next();
      c.header("X-Robots-Tag", "noindex, nofollow");
      const isVersioned = c.res.ok && c.req.path.startsWith("/assets/");
      c.header(
        "Cache-Control",
        isVersioned ? "public, max-age=31536000, immutable" : "no-cache",
      );
    })
    .route("/", api as Hono<E>)
    .get("/", page)
    .get("/s/:code", page)
    .get("/s/:code/", page)
    .get("*", serveStatic({ root: folder }));
}
