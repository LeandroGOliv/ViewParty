import { randomUUID } from "node:crypto";
import type { Browser, Page } from "@playwright/test";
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
