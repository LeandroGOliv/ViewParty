import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { type Env, Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";

/**
 * Delivers the built web app next to the API. In development Vite does it.
 */
export function addSite<E extends Env>(
  api: Hono<E>,
  folder: string,
  livekitUrl: string,
) {
  const pageFile = join(folder, "index.html");
  const page = serveStatic({ path: pageFile });
  const livekit = new URL(livekitUrl).origin;

  return new Hono<E>()
    .use(
      secureHeaders({
        // The address of a room is all that is needed to join it.
        referrerPolicy: "no-referrer",
        xFrameOptions: "DENY",
        // What is not here is blocked, even if someone manages to put it in the page. The
        // video itself does not go through these rules.
        contentSecurityPolicy: {
          defaultSrc: ["'none'"],
          scriptSrc: [
            "'self'",
            ...hashInlineScripts(readFileSync(pageFile, "utf8")),
          ],
          styleSrc: ["'self'"],
          fontSrc: ["'self'"],
          imgSrc: ["'self'"],
          // LiveKit is reached by WebSocket, and by HTTP to find out why it failed.
          connectSrc: ["'self'", livekit, livekit.replace(/^ws/, "http")],
          baseUri: ["'none'"],
          formAction: ["'none'"],
          frameAncestors: ["'none'"],
        },
        permissionsPolicy: {
          camera: ["self"],
          displayCapture: ["self"],
          microphone: false,
          geolocation: false,
        },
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

/** Lets the scripts written in the page itself run, as long as nobody changes them. */
function hashInlineScripts(html: string): string[] {
  // Browsers read every line break as \n before they calculate the hash.
  const scripts = html
    .replaceAll("\r\n", "\n")
    .matchAll(/<script>(.*?)<\/script>/gs);
  return Array.from(scripts, ([, code = ""]) => {
    const hash = createHash("sha256").update(code).digest("base64");
    return `'sha256-${hash}'`;
  });
}
