import { expect, type Page } from "@playwright/test";
import {
  createRoom,
  enter,
  expectToPlay,
  join,
  measureSending,
  newPerson,
  people,
  screenOf,
  sentVersions,
  share,
  test,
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

test("the quality changes without interrupting who watches", {
  tag: "@alone",
}, async ({ browser }) => {
  test.setTimeout(120_000);
  const code = await createRoom();
  const ana = await newPerson(browser);
  await measureSending(ana);
  await enter(ana, code, "Ana");
  await expect(people(ana)).not.toHaveCount(0);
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
  await expectToPlay(screenOf(bia, "Ana"));
  await expect(
    screenOf(bia, "Ana").locator('video[data-mark="same"]'),
  ).toHaveCount(1);
});

test("who watches limits only what they receive", { tag: "@alone" }, async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  const caio = await join(browser, code, "Caio");
  for (const page of [bia, caio]) {
    await page.setViewportSize({ width: 1920, height: 1080 });
  }
  await share(ana);
  for (const page of [bia, caio]) {
    await expect
      .poll(() => receivedHeight(page), { timeout: LARGE_TIMEOUT })
      .toBe(1080);
  }
  await screenOf(bia, "Ana")
    .locator("video")
    .evaluate((element) => {
      element.dataset.mark = "same";
    });

  const limit = bia.getByLabel("Qualidade recebida: Tela de Ana");
  for (const [option, height] of [
    ["medium", 360],
    ["low", 180],
    ["auto", 1080],
  ] as const) {
    await limit.selectOption(option);
    await expect
      .poll(() => receivedHeight(bia), { timeout: LARGE_TIMEOUT })
      .toBe(height);
    expect(await receivedHeight(caio)).toBe(1080);
  }
  await expectToPlay(screenOf(bia, "Ana"));
  await expect(
    screenOf(bia, "Ana").locator('video[data-mark="same"]'),
  ).toHaveCount(1);
});

test("a slow connection gets the small version, and the others do not", {
  tag: "@alone",
}, async ({ browser }) => {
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
          const height = await receivedHeight(slow);
          // In H.264, LiveKit goes from one small version to the other.
          const isSmall = height === 180 || height === 360;
          seen.add(
            `${await receivedHeight(fast)} and ${isSmall ? "small" : height}`,
          );
        }
        return [...seen];
      },
      { timeout: LARGE_TIMEOUT },
    )
    .toEqual(["1080 and small"]);
  await expectToPlay(screenOf(slow, "Ana"));
  closeRelay();
});

test("a version that nobody watches is not sent", { tag: "@alone" }, async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  const ana = await newPerson(browser);
  await measureSending(ana);
  await enter(ana, code, "Ana");
  await expect(people(ana)).not.toHaveCount(0);
  await share(ana);
  const active = async () =>
    (await sentVersions(ana)).map((version) => version.active);

  await expect.poll(active, { timeout: 20_000 }).toEqual([false, false, false]);

  const bia = await join(browser, code, "Bia");
  await bia.setViewportSize({ width: 1920, height: 1080 });
  await expect.poll(async () => (await active()).at(-1)).toBe(true);

  // A small window needs only the small version.
  await bia.setViewportSize({ width: 400, height: 500 });
  await expect.poll(active, { timeout: 20_000 }).toEqual([true, true, false]);
  const bytes = async (index: number) =>
    (await sentVersions(ana))[index]?.bytes;
  // The last pictures of the large version may still be leaving.
  await expect
    .poll(async () => {
      const last = await bytes(2);
      await ana.waitForTimeout(1000);
      return (await bytes(2)) === last;
    })
    .toBe(true);
  const before = await sentVersions(ana);
  await expect.poll(() => bytes(1)).toBeGreaterThan(before[1]?.bytes ?? 0);
  expect(await bytes(2)).toBe(before[2]?.bytes);
});
