import { randomUUID } from "node:crypto";
import {
  type Browser,
  test as base,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  type RoomLimits,
  readLiveKitConfig,
  readRoomLimits,
} from "@viewparty/server/config";
import { createLiveKit } from "@viewparty/server/livekit";

/**
 * The browser is the same in many tests, and Playwright closes only the pages that it opened.
 * The others would go on with their videos, and leave less of the computer for the next test.
 */
export const test = base.extend<{ closePeople: undefined }>({
  closePeople: [
    async ({ browser }, use) => {
      await use(undefined);
      await Promise.all(browser.contexts().map((context) => context.close()));
    },
    { auto: true },
  ],
});

/** Creates a room directly, so that a test can choose its limits. */
export async function createRoom(limits: Partial<RoomLimits> = {}) {
  const code = randomUUID();
  await createLiveKit(readLiveKitConfig(process.env), {
    ...readRoomLimits(process.env),
    ...limits,
  }).createRoom(code, null);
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

/** Opens the menu of a button and chooses one of its options. */
export async function pickIn(page: Page, button: string, option: string) {
  await page.getByRole("button", { name: button }).click();
  await page.getByRole("radio", { name: option }).click();
  await expect(page.getByRole("radio", { name: option })).toBeHidden();
}

export async function join(browser: Browser, code: string, nickname: string) {
  const page = await newPerson(browser);
  await enter(page, code, nickname);
  await expect(people(page)).not.toHaveCount(0);
  return page;
}

export const cameraOf = (page: Page, nickname: string) =>
  page.getByRole("figure", { name: `Câmera de ${nickname}` });

/** Decoding must start and go on, not stop at the first frames. */
export async function expectToPlay(stream: Locator) {
  const countFrames = () =>
    stream.locator("video").evaluate(
      // Firefox does not count the frames of a call in the standard way.
      (element: HTMLVideoElement & { mozPaintedFrames?: number }) =>
        element.mozPaintedFrames ??
        element.getVideoPlaybackQuality().totalVideoFrames,
    );
  await expect.poll(countFrames, { timeout: 20_000 }).toBeGreaterThan(0);
  const before = await countFrames();
  await expect
    .poll(countFrames, { timeout: 20_000 })
    .toBeGreaterThan(before + 10);
}

/** Lets `sentVersions` work. Has to come before the page opens. */
export async function measureSending(page: Page) {
  await page.addInitScript(() => {
    const connections: RTCPeerConnection[] = [];
    Object.assign(window, { connections });
    const Original = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Original {
      constructor(configuration?: RTCConfiguration) {
        super(configuration);
        connections.push(this);
      }
    };
  });
}

type Version = {
  active: boolean;
  bytes: number;
  height: number;
  maxBitrate: number | undefined;
  maxFramerate: number | undefined;
};

/** The versions of the video that are sent, from the smallest to the largest. */
export const sentVersions = (page: Page) =>
  page.evaluate(async () => {
    const connections: RTCPeerConnection[] = Reflect.get(window, "connections");
    const versions: Version[] = [];
    for (const connection of connections) {
      const stats = [...(await connection.getStats()).values()];
      for (const sender of connection.getSenders()) {
        if (sender.track?.kind !== "video") continue;
        for (const encoding of sender.getParameters().encodings) {
          const sent = stats.find(
            ({ type, rid }) => type === "outbound-rtp" && rid === encoding.rid,
          );
          versions.push({
            active: encoding.active ?? true,
            bytes: sent?.bytesSent ?? 0,
            height: sent?.frameHeight ?? 0,
            maxBitrate: encoding.maxBitrate,
            maxFramerate: encoding.maxFramerate,
          });
        }
      }
    }
    return versions;
  });

export const soundOf = (page: Page, nickname: string) =>
  screenOf(page, nickname).locator("audio");

/** The loudest sample that arrives in a moment, before the volume is applied. */
export const loudness = (page: Page, nickname: string) =>
  soundOf(page, nickname).evaluate(async (element: HTMLAudioElement) => {
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    context
      .createMediaStreamSource(element.srcObject as MediaStream)
      .connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    let loudest = 0;
    for (let round = 0; round < 60; round++) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      analyser.getFloatTimeDomainData(samples);
      loudest = Math.max(loudest, ...samples);
    }
    await context.close();
    return loudest;
  });
