import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Hono } from "hono";
import { afterAll, expect, it } from "vitest";
import { addSite } from "./site.ts";

const folder = mkdtempSync(join(tmpdir(), "viewparty-site-"));
mkdirSync(join(folder, "assets"));
writeFileSync(join(folder, "index.html"), "<title>ViewParty</title>");
writeFileSync(join(folder, "assets", "app-abc.js"), "start()");
afterAll(() => rmSync(folder, { recursive: true, force: true }));

const api = new Hono().get("/api/health", (c) => c.json({ status: "ok" }));
const site = addSite(api, folder);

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
