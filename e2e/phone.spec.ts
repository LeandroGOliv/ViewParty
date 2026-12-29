import {
  type Browser,
  devices,
  expect,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  cameraOf,
  createRoom,
  enter,
  expectToPlay,
  join,
  people,
  pickIn,
  screenOf,
  share,
  test,
} from "./app.ts";

const { defaultBrowserType: _, ...PHONE } = devices["Pixel 7"];
const PORTRAIT = { width: 390, height: 780 };
const LANDSCAPE = { width: 780, height: 360 };
const TOUCH_TARGET = 44;

async function joinByPhone(browser: Browser, code: string, nickname: string) {
  const page = await (await browser.newContext(PHONE)).newPage();
  await page.addInitScript(() => {
    Reflect.deleteProperty(MediaDevices.prototype, "getDisplayMedia");
    // The cameras of a phone tell their side.
    const { mediaDevices } = navigator;
    const original = mediaDevices.getUserMedia.bind(mediaDevices);
    mediaDevices.getUserMedia = async (constraints) => {
      const stream = await original(constraints);
      const video = (constraints?.video ?? {}) as MediaTrackConstraints;
      for (const track of stream.getVideoTracks()) {
        const settings = track.getSettings();
        track.getSettings = () => ({
          ...settings,
          facingMode: `${video.facingMode}`,
        });
      }
      return stream;
    };
  });
  await enter(page, code, nickname);
  await expect(people(page)).not.toHaveCount(0);
  return page;
}

const boxOf = async (element: Locator) => {
  const box = await element.boundingBox();
  if (!box) throw new Error("not on the page");
  return { ...box, right: box.x + box.width, bottom: box.y + box.height };
};

async function expectComfortable(page: Page) {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  // The controls of the stage are over its picture.
  for (const bar of await page.locator("figcaption").all()) {
    const tile = await boxOf(bar.locator("xpath=ancestor::figure"));
    const { y, bottom } = await boxOf(bar);
    expect(y).toBeGreaterThanOrEqual(tile.y);
    expect(bottom).toBeLessThanOrEqual(tile.bottom);
  }
  for (const control of await page.locator("button, input, select").all()) {
    if (!(await control.isVisible())) continue;
    const { width, height } = await boxOf(control);
    expect(width).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(height).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
}

test("a phone is comfortable in both directions", async ({ browser }) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  const phone = await joinByPhone(browser, code, "Ana");
  for (const size of [PORTRAIT, LANDSCAPE]) {
    await phone.setViewportSize(size);
    await expectComfortable(phone);
  }

  const friend = await join(browser, code, "Bia");
  await share(friend);
  await friend.getByRole("button", { name: "Ligar câmera" }).click();
  await phone.getByRole("button", { name: "Ligar câmera" }).tap();
  await expectToPlay(screenOf(phone, "Bia"));
  await expect(cameraOf(phone, "Ana (você)")).toBeVisible();

  await phone.setViewportSize(PORTRAIT);
  await expectComfortable(phone);
  expect((await boxOf(screenOf(phone, "Bia"))).bottom).toBeLessThan(
    PORTRAIT.height,
  );
  await expect(phone.getByLabel(/^Qualidade recebida/)).toBeVisible();

  // On its side, the picture and the controls fit without scrolling.
  await phone.setViewportSize(LANDSCAPE);
  await expectComfortable(phone);
  const stage = await boxOf(screenOf(phone, "Bia"));
  expect(stage.y).toBeGreaterThanOrEqual(0);
  expect(stage.bottom).toBeLessThanOrEqual(LANDSCAPE.height);
  const video = await boxOf(screenOf(phone, "Bia").locator("video"));
  expect(video.height).toBeGreaterThan(LANDSCAPE.height * 0.8);
  // The first touch brings the controls back, and the second one uses them.
  const controls = screenOf(phone, "Bia").locator("figcaption");
  await expect(controls).toHaveCSS("opacity", "0");
  const quality = await boxOf(phone.getByLabel(/^Qualidade recebida/));
  // A busy phone, which takes long between the finger and the click.
  await phone.evaluate(() =>
    document.addEventListener(
      "pointerdown",
      () => {
        const end = performance.now() + 800;
        while (performance.now() < end);
      },
      { once: true },
    ),
  );
  await phone.touchscreen.tap(
    quality.x + quality.width / 2,
    quality.y + quality.height / 2,
  );
  await expect(controls).toHaveCSS("opacity", "1");
  await expect(phone.getByRole("radio", { name: "Baixa" })).toBeHidden();
  await pickIn(phone, "Qualidade recebida: Tela de Bia", "Baixa");
  for (const name of ["Desligar câmera", "Usar câmera traseira", "Sair"]) {
    const { y, bottom } = await boxOf(phone.getByRole("button", { name }));
    expect(y).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(LANDSCAPE.height);
  }

  await phone
    .getByRole("button", { name: "Pôr no palco: Câmera de Bia" })
    .tap();
  await expect(cameraOf(phone, "Bia")).toHaveAttribute("aria-current", "true");
});

test("a phone changes between its two cameras", async ({ browser }) => {
  const code = await createRoom();
  const phone = await joinByPhone(browser, code, "Ana");
  const friend = await join(browser, code, "Bia");
  await phone.getByRole("button", { name: "Ligar câmera" }).tap();
  await expectToPlay(cameraOf(friend, "Ana"));

  await phone.getByRole("button", { name: "Usar câmera traseira" }).tap();
  await expect(
    phone.getByRole("button", { name: "Usar câmera frontal" }),
  ).toBeVisible();
  await expectToPlay(cameraOf(friend, "Ana"));
});

test("a phone that was locked goes back to the room", async ({ browser }) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  const phone = await joinByPhone(browser, code, "Ana");
  const friend = await join(browser, code, "Bia");
  await share(friend);
  await expectToPlay(screenOf(phone, "Bia"));

  // Locking hides the page and stops it, and LiveKit then leaves the room.
  const setLocked = (locked: boolean) =>
    phone.evaluate((locked) => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: locked ? "hidden" : "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
      if (locked) window.dispatchEvent(new Event("freeze"));
    }, locked);
  await setLocked(true);
  await expect(people(friend)).toHaveCount(1);
  await setLocked(false);

  await expectToPlay(screenOf(phone, "Bia"));
  await expect(people(friend)).toHaveCount(2);
});

test("a browser without WebRTC says so", async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "RTCPeerConnection");
    // The old name, which LiveKit falls back to.
    Reflect.deleteProperty(window, "webkitRTCPeerConnection");
  });
  await enter(page, await createRoom(), "Ana");
  await expect(
    page.getByRole("alert").filter({ hasText: "Atualize-o" }),
  ).toBeVisible();
});
