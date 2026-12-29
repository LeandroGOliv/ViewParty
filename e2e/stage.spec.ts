import { expect, type Locator, type Page } from "@playwright/test";
import {
  cameraOf,
  createRoom,
  expectToPlay,
  join,
  screenOf,
  share,
  test,
} from "./app.ts";

// One at a time: each test plays many videos.
test.describe.configure({ mode: "default" });

const turnOn = (page: Page) =>
  page.getByRole("button", { name: "Ligar câmera" }).click();
const pick = (page: Page, name: string) =>
  page.getByRole("button", { name: `Pôr no palco: ${name}` });
const stage = (page: Page) => page.locator('figure[aria-current="true"]');
const thumbnails = (page: Page) =>
  page.locator('figure:not([aria-current="true"])');
const receivedHeight = (stream: Locator) =>
  stream
    .locator("video")
    .evaluate((element: HTMLVideoElement) => element.videoHeight);

test("each person has their own stage, with the best version", {
  tag: "@alone",
}, async ({ browser }) => {
  test.setTimeout(120_000);
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  const caio = await join(browser, code, "Caio");
  for (const page of [bia, caio]) {
    await page.setViewportSize({ width: 1920, height: 1080 });
  }
  await turnOn(ana);
  await expect(stage(bia)).toHaveAccessibleName("Câmera de Ana");
  await share(ana);
  await expect(stage(bia)).toHaveAccessibleName("Tela de Ana");
  await expect(stage(caio)).toHaveAccessibleName("Tela de Ana");

  await pick(bia, "Câmera de Ana").click();
  await expect(stage(bia)).toHaveAccessibleName("Câmera de Ana");
  await expect
    .poll(() => receivedHeight(cameraOf(bia, "Ana")), { timeout: 40_000 })
    .toBe(720);
  await expect
    .poll(() => receivedHeight(screenOf(bia, "Ana")), { timeout: 40_000 })
    .toBe(180);
  await expect(stage(caio)).toHaveAccessibleName("Tela de Ana");
  await expect
    .poll(() => receivedHeight(cameraOf(caio, "Ana")), { timeout: 40_000 })
    .toBe(180);

  // Something new does not take the place of what Bia chose.
  await share(caio);
  await expect(screenOf(bia, "Caio")).toBeVisible();
  await expect(stage(bia)).toHaveAccessibleName("Câmera de Ana");
  await ana.getByRole("button", { name: "Desligar câmera" }).click();
  await expect(stage(bia)).toHaveAccessibleName("Tela de Ana");
  await expectToPlay(stage(bia));
});

test("the full screen shows only the stage, and closes in many ways", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  await turnOn(ana);
  await share(ana);
  await expect(stage(bia)).toHaveAccessibleName("Tela de Ana");
  const isFull = () => bia.evaluate(() => document.fullscreenElement !== null);
  const leave = bia.getByRole("button", { name: "Sair da tela cheia" });

  // The controls go away while nobody points at the videos, and come back.
  const controls = stage(bia).locator("figcaption");
  await expect(controls).toHaveCSS("opacity", "0");
  await expect(cameraOf(bia, "Ana").locator("figcaption")).toHaveCSS(
    "opacity",
    "1",
  );
  await stage(bia).hover();
  await expect(controls).toHaveCSS("opacity", "1");

  await bia.getByRole("button", { name: "Tela cheia" }).click();
  await expect(leave).toBeVisible();
  await expect(cameraOf(bia, "Ana")).toBeHidden();
  const { width, height } = bia.viewportSize() ?? { width: 0, height: 0 };
  expect(await stage(bia).locator("video").boundingBox()).toEqual({
    x: 0,
    y: 0,
    width,
    height,
  });
  await expectToPlay(stage(bia));
  await bia.mouse.move(10, 10);
  await expect(controls).toHaveCSS("opacity", "0");
  await bia.mouse.move(50, 50);
  await expect(controls).toHaveCSS("opacity", "1");

  // A key does what it does, even when it also brings the controls back.
  await expect(controls).toHaveCSS("opacity", "0");
  await bia.keyboard.press("2");
  await expect(stage(bia)).toHaveAccessibleName("Câmera de Ana");
  expect(await isFull()).toBe(true);
  await leave.click();
  await expect.poll(isFull).toBe(false);

  // Escape also closes it, but that is done by the window of the browser, missing here.
  await bia.keyboard.press("f");
  await expect.poll(isFull).toBe(true);
  await bia.keyboard.press("f");
  await expect.poll(isFull).toBe(false);
});

test("the link is copied in the bottom right corner", async ({ browser }) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  await ana.context().grantPermissions(["clipboard-write"]);
  await turnOn(ana);
  await expect(stage(ana)).toBeVisible();
  const link = ana.getByRole("button", { name: "Copiar link" });
  const copied = ana.getByText("Link copiado.");

  for (const size of [
    { width: 1280, height: 720 },
    { width: 390, height: 844 },
    { width: 844, height: 390 },
  ]) {
    await ana.setViewportSize(size);
    const box = await link.boundingBox();
    const stream = await stage(ana).boundingBox();
    const leave = await ana.getByRole("button", { name: "Sair" }).boundingBox();
    if (!box || !stream || !leave) throw new Error("not on the page");
    // Nothing is closer to the corner, and it is seen without scrolling.
    expect(size.width - (box.x + box.width)).toBeLessThanOrEqual(16);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    expect(box.y).toBeGreaterThanOrEqual(leave.y);
    expect(box.y + box.height).toBeGreaterThan(stream.y + stream.height - 16);

    await link.click();
    await expect(copied).toBeVisible();
    expect(
      await ana.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    // It is over the page, so it goes away.
    await expect(copied).toBeHidden();
  }
});

const SIZES = {
  computer: { width: 1280, height: 720 },
  phone: { width: 390, height: 844 },
};

test("the layout works from one to six people", { tag: "@alone" }, async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const code = await createRoom();
  const pages: Page[] = [];
  const first = await join(browser, code, "Ana");
  await expect(first.getByText(`/s/${code}`)).toBeVisible();

  for (const name of ["Ana", "Bia", "Caio", "Duda", "Rafa", "Nando"]) {
    const page = pages.length === 0 ? first : await join(browser, code, name);
    pages.push(page);
    await turnOn(page);
    // The most that fits in a room: everyone with a camera, and two screens.
    if (pages.length === 5) await share(page);
    if (pages.length === 6) await share(page);
    const streams = pages.length + Math.max(0, pages.length - 4);

    for (const size of Object.values(SIZES)) {
      await first.setViewportSize(size);
      await expect(thumbnails(first)).toHaveCount(streams - 1);
      await expectGoodLayout(first, size);
    }
  }
});

async function expectGoodLayout(page: Page, size: { width: number }) {
  const boxOf = async (stream: Locator) => {
    const box = await stream.boundingBox();
    if (!box) throw new Error("not on the page");
    return { ...box, right: box.x + box.width, bottom: box.y + box.height };
  };
  await expect
    .poll(async () => (await boxOf(stage(page))).width)
    .toBeLessThanOrEqual(size.width);
  const main = await boxOf(stage(page));
  const all = [main];
  for (const one of await thumbnails(page).all()) all.push(await boxOf(one));

  for (const [index, one] of all.entries()) {
    expect(one.x).toBeGreaterThanOrEqual(0);
    expect(one.right).toBeLessThanOrEqual(size.width);
    if (index > 0) expect(one.width).toBeLessThan(main.width);
    for (const other of all.slice(index + 1)) {
      const apart =
        one.right <= other.x ||
        other.right <= one.x ||
        one.bottom <= other.y ||
        other.bottom <= one.y;
      expect(apart).toBe(true);
    }
  }
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  for (const control of await page.locator("figure :is(button, input)").all()) {
    if (!(await control.isVisible())) continue;
    const { right } = await boxOf(control);
    const tile = await boxOf(control.locator("xpath=ancestor::figure"));
    expect(right).toBeLessThanOrEqual(tile.right);
  }
  // Neither the picture on the stage nor the thumbnails are cut.
  for (const video of await page.locator("video").all()) {
    await expect(video).toHaveCSS("object-fit", "contain");
  }
}
