import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";
import { readLiveKitConfig } from "@viewparty/server/config";
import { createLiveKit } from "@viewparty/server/livekit";

process.loadEnvFile(fileURLToPath(new URL("../.env.example", import.meta.url)));
const config = readLiveKitConfig(process.env);
const liveKit = createLiveKit(config);

async function join(page: Page, code: string, identity: string) {
  const token = await liveKit.createToken(code, identity);
  const access = new URLSearchParams({ url: config.url, token });
  await page.goto(`/video-test.html#${access}`);
}

test("a screen shared in one browser is decoded in another", async ({
  browser,
}) => {
  const code = randomUUID();
  await liveKit.createRoom(code);
  const streamer = await (await browser.newContext()).newPage();
  const viewer = await (await browser.newContext()).newPage();
  await Promise.all([
    join(streamer, code, "streamer"),
    join(viewer, code, "viewer"),
  ]);
  await expect(streamer.getByRole("status")).toHaveText("Conectado");
  await expect(viewer.getByRole("status")).toHaveText("Conectado");

  await streamer.getByRole("button", { name: "Compartilhar tela" }).click();

  const frames = viewer.getByTestId("decoded-frames");
  const countFrames = async () => Number(await frames.textContent());
  await expect.poll(countFrames, { timeout: 15_000 }).toBeGreaterThan(0);
  // Decoding must go on, not stop at the first frames.
  for (let round = 0; round < 3; round++) {
    const before = await countFrames();
    await expect.poll(countFrames).toBeGreaterThan(before + 5);
  }
});

test("a room that was not created cannot be joined", async ({ page }) => {
  await join(page, randomUUID(), "viewer");

  await expect(page.getByRole("status")).toHaveText("Não foi possível entrar");
});
