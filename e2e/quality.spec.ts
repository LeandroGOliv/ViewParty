import { expect, type Page, test } from "@playwright/test";
import {
  createRoom,
  enter,
  expectToPlay,
  join,
  newPerson,
  people,
  screenOf,
  share,
} from "./app.ts";
import { limitDownload } from "./slow-network.ts";

// One at a time: encoding many large videos at once would slow all of them down.
test.describe.configure({ mode: "default" });

// On a busy computer the browser underestimates the network at first, and takes a while
// to send the large version again.
const LARGE_TIMEOUT = 70_000;

const receivedHeight = (page: Page) =>
  screenOf(page, "Ana")
    .locator("video")
    .evaluate((element: HTMLVideoElement) => element.videoHeight);

/** A person whose outgoing video can be measured. */
async function joinMeasured(page: Page, code: string) {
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
  await enter(page, code, "Ana");
  await expect(people(page)).not.toHaveCount(0);
}

type Version = {
  active: boolean;
  bytes: number;
  height: number;
  maxBitrate: number | undefined;
  maxFramerate: number | undefined;
};

/** The versions of the video that are sent, from the smallest to the largest. */
const sentVersions = (page: Page) =>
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

test("the quality changes without interrupting who watches", async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const code = await createRoom();
  const ana = await newPerson(browser);
  await joinMeasured(ana, code);
  const bia = await join(browser, code, "Bia");
  await bia.setViewportSize({ width: 1920, height: 1080 });
  await share(ana);
  await expect
    .poll(() => receivedHeight(bia), { timeout: LARGE_TIMEOUT })
    .toBe(1080);
  expect((await sentVersions(ana)).at(-1)).toMatchObject({
    maxBitrate: 8_000_000,
    maxFramerate: 60,
  });
  // A new <video> would lose this mark.
  await screenOf(bia, "Ana")
    .locator("video")
    .evaluate((element) => {
      element.dataset.mark = "same";
    });

  await ana.getByLabel("Qualidade").selectOption("720p30");
  await expect
    .poll(() => receivedHeight(bia), { timeout: LARGE_TIMEOUT })
    .toBe(720);
  expect((await sentVersions(ana)).at(-1)).toMatchObject({
    maxBitrate: 2_000_000,
    maxFramerate: 30,
  });

  await ana.getByLabel("Qualidade").selectOption("1080p60");
  await expect
    .poll(() => receivedHeight(bia), { timeout: LARGE_TIMEOUT })
    .toBe(1080);
  await expectToPlay(bia, "Ana");
  await expect(
    screenOf(bia, "Ana").locator('video[data-mark="same"]'),
  ).toHaveCount(1);
});

test("a slow connection gets the small version, and the others do not", async ({
  browser,
}) => {
  test.setTimeout(100_000);
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const fast = await join(browser, code, "Bia");
  const slow = await newPerson(browser);
  // The test pattern needs more than this in the large version, and less in the small.
  const closeRelay = await limitDownload(slow, 500_000);
  await enter(slow, code, "Caio");
  await expect(people(slow)).not.toHaveCount(0);
  for (const page of [fast, slow]) {
    await page.setViewportSize({ width: 1920, height: 1080 });
  }
  await ana.getByRole("button", { name: "Mostrar tela" }).click();
  await ana.getByLabel("Qualidade").selectOption("1080p30");
  await ana.getByRole("button", { name: "Escolher o que mostrar" }).click();

  // A steady period, because browsers take some time to measure the network, and
  // LiveKit tries the large version again from time to time.
  await expect
    .poll(
      async () => {
        const seen = new Set<string>();
        for (let round = 0; round < 10; round++) {
          await ana.waitForTimeout(400);
          seen.add(
            `${await receivedHeight(fast)} and ${await receivedHeight(slow)}`,
          );
        }
        return [...seen];
      },
      { timeout: LARGE_TIMEOUT },
    )
    .toEqual(["1080 and 360"]);
  await expectToPlay(slow, "Ana");
  closeRelay();
});

test("a version that nobody watches is not sent", async ({ browser }) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  const ana = await newPerson(browser);
  await joinMeasured(ana, code);
  await share(ana);
  const active = async () =>
    (await sentVersions(ana)).map((version) => version.active);

  await expect.poll(active, { timeout: 20_000 }).toEqual([false, false]);

  const bia = await join(browser, code, "Bia");
  await bia.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => (await active()).at(-1)).toBe(true);

  // A small window needs only the small version.
  await bia.setViewportSize({ width: 400, height: 500 });
  await expect.poll(active, { timeout: 20_000 }).toEqual([true, false]);
  const before = await sentVersions(ana);
  await ana.waitForTimeout(1000);
  const after = await sentVersions(ana);
  expect(after[0]?.bytes).toBeGreaterThan(before[0]?.bytes ?? 0);
  expect(after[1]?.bytes).toBe(before[1]?.bytes);
});
