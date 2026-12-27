import { randomUUID } from "node:crypto";
import { type Browser, expect, type Page } from "@playwright/test";
import {
  type RoomLimits,
  readLiveKitConfig,
  readRoomLimits,
} from "@viewparty/server/config";
import { createLiveKit } from "@viewparty/server/livekit";

/** Creates a room directly, so that a test can choose its limits. */
export async function createRoom(limits: Partial<RoomLimits> = {}) {
  const code = randomUUID();
  await createLiveKit(readLiveKitConfig(process.env), {
    ...readRoomLimits(process.env),
    ...limits,
  }).createRoom(code);
  return code;
}

/** A page of someone else: it shares nothing with the other pages. */
export async function newPerson(browser: Browser): Promise<Page> {
  return (await browser.newContext()).newPage();
}

export async function enter(page: Page, code: string, nickname: string) {
  await page.goto(`/s/${code}`);
  await page.getByLabel("Seu apelido").fill(nickname);
  await page.getByRole("button", { name: "Entrar" }).click();
}

/** The names in the list of participants. */
export const people = (page: Page) =>
  page.getByRole("list", { name: "Participantes" }).getByRole("listitem");

export const screenOf = (page: Page, nickname: string) =>
  page.getByRole("figure", { name: `Tela de ${nickname}` });

export async function share(page: Page) {
  await page.getByRole("button", { name: "Mostrar tela" }).click();
  await page.getByRole("button", { name: "Escolher o que mostrar" }).click();
}

export async function join(browser: Browser, code: string, nickname: string) {
  const page = await newPerson(browser);
  await enter(page, code, nickname);
  await expect(people(page)).not.toHaveCount(0);
  return page;
}

/** Decoding must start and go on, not stop at the first frames. */
export async function expectToPlay(page: Page, nickname: string) {
  const video = screenOf(page, nickname).locator("video");
  const countFrames = () =>
    video.evaluate(
      (element: HTMLVideoElement) =>
        element.getVideoPlaybackQuality().totalVideoFrames,
    );
  await expect.poll(countFrames, { timeout: 15_000 }).toBeGreaterThan(0);
  const before = await countFrames();
  await expect.poll(countFrames).toBeGreaterThan(before + 10);
}
