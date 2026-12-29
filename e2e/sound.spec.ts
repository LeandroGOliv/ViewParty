import { expect } from "@playwright/test";
import {
  createRoom,
  enter,
  join,
  loudness,
  newPerson,
  people,
  screenOf,
  share,
  soundOf,
  test,
} from "./app.ts";

test("the sound of a screen arrives, with a volume for each person", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  const caio = await join(browser, code, "Caio");
  await share(ana);
  // On the stage of Caio, before another one arrives.
  await expect(soundOf(caio, "Ana")).toHaveJSProperty("muted", false);
  await share(bia);

  await expect.poll(() => loudness(caio, "Ana")).toBeGreaterThan(0.01);
  await expect(screenOf(ana, "Ana (você)")).toContainText("Com som");
  await expect(soundOf(ana, "Ana (você)")).toHaveCount(0);

  // The volume opens for who points at the sound.
  await caio.getByRole("button", { name: "Silenciar Ana" }).hover();
  await caio.getByLabel("Volume de Ana").fill("20");
  await expect(soundOf(caio, "Ana")).toHaveJSProperty("volume", 0.2);
  await expect(soundOf(caio, "Bia")).toHaveJSProperty("volume", 1);
  await expect(soundOf(bia, "Ana")).toHaveJSProperty("volume", 1);
});

test("only the stage is heard, until the person asks for another", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  const caio = await join(browser, code, "Caio");
  await share(ana);
  await expect(soundOf(caio, "Ana")).toHaveJSProperty("muted", false);
  await share(bia);
  await expect(soundOf(caio, "Bia")).toHaveJSProperty("muted", true);

  await caio.getByRole("button", { name: "Pôr no palco: Tela de Bia" }).click();
  await expect(soundOf(caio, "Bia")).toHaveJSProperty("muted", false);
  await expect(soundOf(caio, "Bia")).toHaveJSProperty("paused", false);
  await expect(soundOf(caio, "Ana")).toHaveJSProperty("muted", true);

  await caio.getByRole("button", { name: "Ativar som de Ana" }).click();
  await expect(soundOf(caio, "Ana")).toHaveJSProperty("muted", false);
  await expect(soundOf(caio, "Bia")).toHaveJSProperty("muted", false);
});

test("a screen without sound says so", async ({ browser }) => {
  const code = await createRoom();
  const streamer = await newPerson(browser);
  await streamer.addInitScript(() => {
    const capture = navigator.mediaDevices.getDisplayMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getDisplayMedia = (options) =>
      capture({ ...options, audio: false });
  });
  await enter(streamer, code, "Ana");
  await expect(people(streamer)).toHaveCount(1);
  const viewer = await join(browser, code, "Bia");
  await share(streamer);

  await expect(screenOf(viewer, "Ana")).toContainText("Sem som");
  await expect(screenOf(streamer, "Ana (você)")).toContainText("Sem som");
});

test("blocked sound is turned on by a button", async ({ browser }) => {
  const code = await createRoom();
  await share(await join(browser, code, "Ana"));
  await share(await join(browser, code, "Bia"));

  const viewer = await newPerson(browser);
  // Like a browser that waits for a click before it plays any sound.
  await viewer.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      return this instanceof HTMLAudioElement && !Reflect.get(window, "clicked")
        ? Promise.reject(new DOMException("blocked", "NotAllowedError"))
        : play.call(this);
    };
  });
  await enter(viewer, code, "Caio");
  await expect(soundOf(viewer, "Bia")).toHaveCount(1);
  const button = viewer.getByRole("button", { name: "Ativar o som" });
  await expect(button).toBeVisible();

  await viewer.evaluate(() => Object.assign(window, { clicked: true }));
  await button.click();
  await expect(button).toBeHidden();
  await expect(soundOf(viewer, "Ana")).toHaveJSProperty("paused", false);
  await expect(soundOf(viewer, "Ana")).toHaveJSProperty("muted", false);
  await expect(soundOf(viewer, "Bia")).toHaveJSProperty("muted", true);
});
