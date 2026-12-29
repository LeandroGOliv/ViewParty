import { expect, type Page } from "@playwright/test";
import {
  cameraOf,
  createRoom,
  expectToPlay,
  join,
  screenOf,
  share,
  test,
} from "./app.ts";

const isFloating = (page: Page) =>
  page.evaluate(() => document.pictureInPictureElement !== null);

test("a floating stream keeps the best version, and closes when it ends", {
  tag: "@alone",
}, async ({ browser }) => {
  test.setTimeout(120_000);
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  await ana.getByRole("button", { name: "Ligar câmera" }).click();
  await share(ana);
  const shared = screenOf(bia, "Ana");
  await expectToPlay(shared);

  const open = bia.getByRole("button", {
    name: "Abrir picture-in-picture",
    exact: true,
  });
  await open.click();
  await expect.poll(() => isFloating(bia)).toBe(true);
  await expect(
    bia.getByRole("button", { name: "Fechar picture-in-picture" }),
  ).toBeVisible();
  // As the window itself does it.
  await bia.evaluate(() => document.exitPictureInPicture());
  await expect(open).toBeVisible();
  await expectToPlay(shared);

  await open.click();
  await expect.poll(() => isFloating(bia)).toBe(true);
  await bia
    .getByRole("button", { name: "Pôr no palco: Câmera de Ana" })
    .click();
  await expect(cameraOf(bia, "Ana")).toHaveAttribute("aria-current", "true");
  await expect
    .poll(
      () =>
        shared
          .locator("video")
          .evaluate((element: HTMLVideoElement) => element.videoHeight),
      { timeout: 70_000 },
    )
    .toBe(1080);
  await expectToPlay(shared);

  await ana.getByRole("button", { name: "Parar tela" }).click();
  await expect(shared).toHaveCount(0);
  await expect.poll(() => isFloating(bia)).toBe(false);
  await expectToPlay(cameraOf(bia, "Ana"));
});
