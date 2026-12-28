import { expect, type Page } from "@playwright/test";
import {
  cameraOf,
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

// One at a time: each test plays many videos.
test.describe.configure({ mode: "default" });

const turnOn = (page: Page) =>
  page.getByRole("button", { name: "Ligar câmera" }).click();

/** Keeps what the page asked for and what it received from the browser. */
async function joinObserved(page: Page, code: string) {
  await page.addInitScript(() => {
    const asked: MediaStreamConstraints[] = [];
    const tracks: MediaStreamTrack[] = [];
    Object.assign(window, { asked, tracks });
    const { mediaDevices } = navigator;
    const original = mediaDevices.getUserMedia.bind(mediaDevices);
    mediaDevices.getUserMedia = async (constraints = {}) => {
      asked.push(constraints);
      const stream = await original(constraints);
      tracks.push(...stream.getTracks());
      return stream;
    };
  });
  await enter(page, code, "Ana");
  await expect(people(page)).not.toHaveCount(0);
}

const trackStates = (page: Page) =>
  page.evaluate(() => {
    const tracks: MediaStreamTrack[] = Reflect.get(window, "tracks");
    return tracks.map(({ kind, label, readyState }) => ({
      kind,
      label,
      readyState,
    }));
  });

test("the six people use their cameras at the same time", {
  tag: "@alone",
}, async ({ browser }) => {
  test.setTimeout(120_000);
  const code = await createRoom();
  const names = ["Ana", "Bia", "Caio", "Duda", "Rafa", "Nando"];
  const pages: Page[] = [];
  for (const name of names) pages.push(await join(browser, code, name));
  for (const page of pages) await turnOn(page);

  await Promise.all(
    pages.flatMap((page, index) =>
      names.map((name, other) =>
        expectToPlay(cameraOf(page, index === other ? `${name} (você)` : name)),
      ),
    ),
  );
});

test("a camera goes together with a screen, in a smaller version", {
  tag: "@alone",
}, async ({ browser }) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  const ana = await newPerson(browser);
  await measureSending(ana);
  await joinObserved(ana, code);
  const bia = await join(browser, code, "Bia");
  await bia.setViewportSize({ width: 1920, height: 1080 });

  await turnOn(ana);
  const active = async () =>
    (await sentVersions(ana)).map((version) => version.active);
  await expect.poll(async () => (await active()).at(-1)).toBe(true);

  await share(ana);
  await expectToPlay(screenOf(bia, "Ana"));
  // Now the camera is a thumbnail, and nobody asks for its largest version.
  await expect
    .poll(async () => (await active()).slice(0, 3), { timeout: 20_000 })
    .toEqual([true, false, false]);
  await expectToPlay(cameraOf(bia, "Ana"));
  expect(
    await cameraOf(bia, "Ana")
      .locator("video")
      .evaluate((element: HTMLVideoElement) => element.videoHeight),
  ).toBe(180);

  const asked: MediaStreamConstraints[] = await ana.evaluate(() =>
    Reflect.get(window, "asked"),
  );
  expect(asked.length).toBeGreaterThan(0);
  expect(asked.filter(({ audio }) => audio)).toEqual([]);
});

test("the camera changes on air, is released, and starts off", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await newPerson(browser);
  await joinObserved(ana, code);
  const bia = await join(browser, code, "Bia");
  await turnOn(ana);
  await expectToPlay(cameraOf(bia, "Ana"));

  const select = ana.getByLabel("Câmera", { exact: true });
  // Chromium has three fake cameras here, and no frame of the second one, which is in
  // shades of gray, goes through WebRTC.
  const other = "fake_device_2";
  await expect(select.locator("option:checked")).toHaveText("fake_device_0");
  await select.selectOption({ label: other });
  await expect
    .poll(async () => (await trackStates(ana)).at(-1))
    .toEqual({ kind: "video", label: other, readyState: "live" });
  await expectToPlay(cameraOf(bia, "Ana"));

  await ana.getByRole("button", { name: "Desligar câmera" }).click();
  await expect(cameraOf(bia, "Ana")).toBeHidden();
  expect(
    (await trackStates(ana)).filter(({ readyState }) => readyState === "live"),
  ).toEqual([]);

  // The choice is remembered, but not that the camera was on.
  await turnOn(ana);
  await expect(select.locator("option:checked")).toHaveText(other);
  await ana.reload();
  await expect(people(ana)).toHaveCount(2);
  await expect(ana.getByRole("button", { name: "Ligar câmera" })).toBeVisible();
  await expect(cameraOf(bia, "Ana")).toBeHidden();
  expect(await trackStates(ana)).toEqual([]);
});

test("only a camera that faces the person is mirrored, and only for them", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await newPerson(browser);
  // Makes the third fake camera look like the back camera of a phone.
  await ana.addInitScript(() => {
    const original = MediaStreamTrack.prototype.getSettings;
    MediaStreamTrack.prototype.getSettings = function () {
      const facingMode =
        this.label === "fake_device_2" ? "environment" : "user";
      return { ...original.call(this), facingMode };
    };
  });
  await enter(ana, code, "Ana");
  await expect(people(ana)).not.toHaveCount(0);
  const bia = await join(browser, code, "Bia");
  await turnOn(ana);

  const own = cameraOf(ana, "Ana (você)").locator("video");
  const received = cameraOf(bia, "Ana").locator("video");
  await expect(own).toHaveCSS("transform", "matrix(-1, 0, 0, 1, 0, 0)");
  await expect(received).toHaveCSS("transform", "none");

  await ana
    .getByLabel("Câmera", { exact: true })
    .selectOption({ label: "fake_device_2" });
  await expect(own).toHaveCSS("transform", "none");
  await expect(received).toHaveCSS("transform", "none");
});

test("a blocked camera is explained", async ({ browser }) => {
  const ana = await newPerson(browser);
  await ana.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Permission denied", "NotAllowedError");
    };
  });
  await enter(ana, await createRoom(), "Ana");
  await turnOn(ana);

  await expect(ana.getByRole("alert")).toContainText("bloqueou a câmera");
});
