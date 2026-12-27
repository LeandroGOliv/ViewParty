import { type Browser, expect, type Page, test } from "@playwright/test";
import { createRoom, enter, newPerson, people } from "./app.ts";

const screenOf = (page: Page, nickname: string) =>
  page.getByRole("figure", { name: `Tela de ${nickname}` });
const share = (page: Page) =>
  page.getByRole("button", { name: "Mostrar tela" }).click();

async function join(browser: Browser, code: string, nickname: string) {
  const page = await newPerson(browser);
  await enter(page, code, nickname);
  await expect(people(page)).not.toHaveCount(0);
  return page;
}

/** Decoding must start and go on, not stop at the first frames. */
async function expectToPlay(page: Page, nickname: string) {
  const video = screenOf(page, nickname).locator("video");
  const countFrames = () =>
    video.evaluate(
      (element: HTMLVideoElement) =>
        element.getVideoPlaybackQuality().totalVideoFrames,
    );
  await expect.poll(countFrames, { timeout: 15_000 }).toBeGreaterThan(0);
  const before = await countFrames();
  await expect.poll(countFrames).toBeGreaterThan(before + 10);
}

test("a screen reaches who is there and who arrives later, until it stops", async ({
  browser,
}) => {
  const code = await createRoom();
  const streamer = await join(browser, code, "Ana");
  const viewer = await join(browser, code, "Bia");

  await share(streamer);
  await expectToPlay(viewer, "Ana");
  await expectToPlay(streamer, "Ana (você)");

  const late = await join(browser, code, "Caio");
  await expectToPlay(late, "Ana");

  await streamer.getByRole("button", { name: "Parar tela" }).click();
  for (const [page, name] of [
    [viewer, "Ana"],
    [late, "Ana"],
    [streamer, "Ana (você)"],
  ] as const) {
    await expect(screenOf(page, name)).toBeHidden();
  }
});

test("stopping by the browser's own control ends it for everyone", async ({
  browser,
}) => {
  const code = await createRoom();
  const streamer = await newPerson(browser);
  await streamer.addInitScript(() => {
    const capture = navigator.mediaDevices.getDisplayMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getDisplayMedia = async (options) => {
      const stream = await capture(options);
      Object.assign(window, { captured: stream.getVideoTracks()[0] });
      return stream;
    };
  });
  await enter(streamer, code, "Ana");
  const viewer = await join(browser, code, "Bia");
  await share(streamer);
  await expect(screenOf(viewer, "Ana")).toBeVisible();

  // What the browser does when its "stop sharing" is pressed.
  await streamer.evaluate(() => {
    const track: MediaStreamTrack = Reflect.get(window, "captured");
    track.stop();
    track.dispatchEvent(new Event("ended"));
  });

  await expect(screenOf(viewer, "Ana")).toBeHidden();
  await expect(
    streamer.getByRole("button", { name: "Mostrar tela" }),
  ).toBeVisible();
});

test("a third person waits for one of the two screens to end", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  const caio = await join(browser, code, "Caio");
  await share(ana);
  await share(bia);

  const button = caio.getByRole("button", { name: "Mostrar tela" });
  await expect(button).toHaveAttribute("aria-disabled", "true");
  await expect(button).toHaveAccessibleDescription(
    "Já há duas telas no ar. Espere uma terminar.",
  );

  await ana.getByRole("button", { name: "Parar tela" }).click();
  await expect(button).not.toHaveAttribute("aria-disabled");
  await button.click();
  await expectToPlay(bia, "Caio");
});

test("the screen disappears when who shares it leaves", async ({ browser }) => {
  const code = await createRoom();
  const viewer = await join(browser, code, "Bia");

  const leaving = await join(browser, code, "Ana");
  await share(leaving);
  await expect(screenOf(viewer, "Ana")).toBeVisible();
  await leaving.getByRole("button", { name: "Sair" }).click();
  await expect(screenOf(viewer, "Ana")).toBeHidden();
});

test("the screen disappears when who shares it crashes", async ({
  browser,
}) => {
  // LiveKit waits some time for who disappeared to come back.
  test.setTimeout(60_000);
  const code = await createRoom();
  const viewer = await join(browser, code, "Bia");
  const crashing = await join(browser, code, "Caio");
  await share(crashing);
  await expect(screenOf(viewer, "Caio")).toBeVisible();
  // The page dies without a chance to say goodbye.
  await crashing.goto("chrome://crash").catch(() => {});
  await expect(screenOf(viewer, "Caio")).toBeHidden({ timeout: 40_000 });
});

test("a browser that cannot capture a screen still watches", async ({
  browser,
}) => {
  const code = await createRoom();
  const viewer = await newPerson(browser);
  await viewer.addInitScript(() => {
    Reflect.deleteProperty(MediaDevices.prototype, "getDisplayMedia");
  });
  await enter(viewer, code, "Bia");
  await expect(people(viewer)).toHaveCount(1);
  await expect(
    viewer.getByRole("button", { name: "Mostrar tela" }),
  ).toBeHidden();

  await share(await join(browser, code, "Ana"));
  await expectToPlay(viewer, "Ana");
});
