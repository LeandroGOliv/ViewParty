import { expect, type Page } from "@playwright/test";
import {
  createRoom,
  expectToPlay,
  join,
  screenOf,
  share,
  test,
} from "./app.ts";

const DARK = "rgb(25, 22, 34)";
const LIGHT = "rgb(243, 239, 250)";
const theme = (page: Page) => page.getByRole("switch", { name: "Tema claro" });
const body = (page: Page) => page.locator("body");

test("the theme starts dark, and the choice is there before the page is drawn", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(body(page)).toHaveCSS("background-color", DARK);

  await theme(page).focus();
  await page.keyboard.press("Space");
  await expect(body(page)).toHaveCSS("background-color", LIGHT);

  // Without the app, only what the page itself does is left.
  await page.route(/\.(tsx|js)(\?|$)/, (route) => route.abort());
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("the theme changes in a room without interrupting the video, and the full screen stays dark", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  await share(ana);
  const bia = await join(browser, code, "Bia");
  const video = screenOf(bia, "Ana").locator("video");
  await expectToPlay(screenOf(bia, "Ana"));
  await video.evaluate((element) => Object.assign(element, { same: true }));

  await theme(bia).click();
  await expect(body(bia)).toHaveCSS("background-color", LIGHT);
  await expectToPlay(screenOf(bia, "Ana"));
  expect(await video.evaluate((element) => "same" in element)).toBe(true);

  await bia.keyboard.press("f");
  await expect(bia.locator(":fullscreen")).toHaveCSS(
    "color",
    "rgb(225, 225, 230)",
  );
});

test("the theme fits a small phone, before and inside a room", async ({
  browser,
}) => {
  const page = await join(browser, await createRoom(), "Ana");
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of [page.url(), "/"]) {
    await page.goto(path);
    await expect(theme(page)).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    // Nothing is under it.
    const [mine, title] = await Promise.all([
      theme(page).boundingBox(),
      page.getByRole("heading", { level: 1 }).boundingBox(),
    ]);
    const bottom = (mine?.y ?? 0) + (mine?.height ?? 0);
    expect(bottom).toBeLessThanOrEqual(title?.y ?? 0);
  }
});
