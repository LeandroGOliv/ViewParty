import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { afterAll, expect, it } from "vitest";
import { addSite } from "./site.ts";

const folder = mkdtempSync(join(tmpdir(), "viewparty-site-"));
mkdirSync(join(folder, "assets"));
const THEME = '\n  document.documentElement.dataset.theme = "light";\n';
writeFileSync(
  join(folder, "index.html"),
  // Browsers read every line break as \n, also in a copy made on Windows.
  `<title>ViewParty</title><script>${THEME}</script><script type="module" src="/assets/app-abc.js"></script>`.replaceAll(
    "\n",
    "\r\n",
  ),
);
writeFileSync(join(folder, "assets", "app-abc.js"), "start()");
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const api = new Hono().get("/api/health", (c) => c.json({ status: "ok" }));
const site = addSite(api, folder, "wss://livekit.example.com");

it.each(["/", "/s/a-room-code", "/s/a-room-code/"])(
  "opens the page at %s, and always asks for the latest one",
  async (path) => {
    const response = await site.request(path);

    expect(response.status).toBe(200);
    expect(await response.text()).toContain("ViewParty");
    expect(response.headers.get("Cache-Control")).toBe("no-cache");
  },
);

it("lets browsers keep the files whose name changes with the content", async () => {
  const response = await site.request("/assets/app-abc.js");

  expect(await response.text()).toBe("start()");
  expect(response.headers.get("Cache-Control")).toContain("immutable");
});

it("keeps the API, and does not answer with the page to what does not exist", async () => {
  expect((await site.request("/api/health")).status).toBe(200);
  for (const path of ["/api/nothing", "/assets/gone.js", "/wp-login.php"]) {
    const response = await site.request(path);
    expect(response.status).toBe(404);
    expect(response.headers.get("Cache-Control")).not.toContain("immutable");
  }
});

it("keeps links to rooms away from other sites and from search engines", async () => {
  const { headers } = await site.request("/s/a-room-code");

  expect(headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(headers.get("X-Robots-Tag")).toBe("noindex, nofollow");
  expect(headers.get("X-Frame-Options")).toBe("DENY");
});

it("runs only its own scripts, and talks only to itself and to LiveKit", async () => {
  const { headers } = await site.request("/s/a-room-code");

  const rules = Object.fromEntries(
    (headers.get("Content-Security-Policy") ?? "").split("; ").map((rule) => {
      const [name, ...sources] = rule.split(" ");
      return [name, sources];
    }),
  );
  const hash = createHash("sha256").update(THEME).digest("base64");
  expect(rules).toEqual({
    "default-src": ["'none'"],
    "script-src": ["'self'", `'sha256-${hash}'`],
    "style-src": ["'self'"],
    "font-src": ["'self'"],
    "img-src": ["'self'"],
    "connect-src": [
      "'self'",
      "wss://livekit.example.com",
      "https://livekit.example.com",
    ],
    "base-uri": ["'none'"],
    "form-action": ["'none'"],
    "frame-ancestors": ["'none'"],
  });
});

it("may use the camera and the screen, and never the microphone", async () => {
  const { headers } = await site.request("/");

  const policy = headers.get("Permissions-Policy");
  expect(policy).toContain("camera=(self)");
  expect(policy).toContain("display-capture=(self)");
  expect(policy).toContain("microphone=()");
});
