import { chromium, expect } from "@playwright/test";
import {
  cameraOf,
  createRoom,
  enter,
  expectToPlay,
  loudness,
  people,
  screenOf,
  share,
  test,
} from "./app.ts";

// The friend always uses Chromium, which is the main target.
test("enters, watches with sound and uses the camera", {
  tag: "@engines",
}, async ({ baseURL, page }) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  await enter(page, code, "Ana");
  await expect(people(page)).toHaveCount(1);

  const browser = await chromium.launch({
    args: [
      "--use-fake-ui-for-media-stream",
      "--use-fake-device-for-media-stream",
    ],
  });
  const friend = await browser.newPage({ baseURL: baseURL ?? "" });
  await enter(friend, code, "Bia");
  await expect(people(friend)).toHaveCount(2);

  await share(friend);
  await expectToPlay(screenOf(page, "Bia"));
  await expect.poll(() => loudness(page, "Bia")).toBeGreaterThan(0.01);

  await page.getByRole("button", { name: "Ligar câmera" }).click();
  await expectToPlay(cameraOf(friend, "Ana"));
  await expectToPlay(cameraOf(page, "Ana (você)"));
  await browser.close();
});
