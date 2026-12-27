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

const CODEC = "av1";

const diagnosis = (page: Page) =>
  page.getByRole("table", { name: "Diagnóstico" }).getByRole("row");

/** The browser of this person neither offers nor accepts the codec. */
async function forgetCodec(page: Page, codec: string) {
  await page.addInitScript((codec) => {
    const prototype = RTCPeerConnection.prototype;
    for (const name of ["createOffer", "createAnswer"] as const) {
      const original = prototype[name] as () => Promise<unknown>;
      Object.assign(prototype, {
        [name](this: RTCPeerConnection, ...options: []) {
          const { codecs = [] } = RTCRtpReceiver.getCapabilities("video") ?? {};
          for (const transceiver of this.getTransceivers()) {
            if (transceiver.receiver.track.kind !== "video") continue;
            transceiver.setCodecPreferences(
              codecs.filter(
                ({ mimeType }) => mimeType.toLowerCase() !== `video/${codec}`,
              ),
            );
          }
          return original.apply(this, options);
        },
      });
    }
  }, codec);
}

test("the diagnosis shows what is sent and what is received", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  const bia = await join(browser, code, "Bia");
  await share(ana);
  await expectToPlay(screenOf(bia, "Ana"));

  for (const [page, direction] of [
    [ana, "Enviando"],
    [bia, "Recebendo"],
  ] as const) {
    await page.keyboard.press("d");
    await expect(
      diagnosis(page).filter({
        hasText: new RegExp(`Tela de Ana${direction}.*×(360|1080)\\d+\\d,\\d`),
      }),
    ).not.toHaveCount(0);
    await page.keyboard.press("d");
    await expect(diagnosis(page)).toHaveCount(0);
  }
});

test("a browser without the codec of the screen still watches", async ({
  browser,
}) => {
  test.setTimeout(60_000);
  const code = await createRoom();
  const ana = await newPerson(browser);
  await ana.addInitScript(
    (codec) => localStorage.setItem("viewparty:codec", codec),
    CODEC,
  );
  await enter(ana, code, "Ana");
  await expect(people(ana)).not.toHaveCount(0);
  const bia = await join(browser, code, "Bia");
  await share(ana);
  await expectToPlay(screenOf(bia, "Ana"));
  await bia.keyboard.press("d");
  await expect(diagnosis(bia).filter({ hasText: /AV1/i })).toHaveCount(1);

  const old = await newPerson(browser);
  await forgetCodec(old, CODEC);
  await enter(old, code, "Caio");
  await expectToPlay(screenOf(old, "Ana"));
  await old.keyboard.press("d");
  await expect(diagnosis(old).filter({ hasText: "VP8" })).toHaveCount(1);
  await expectToPlay(screenOf(bia, "Ana"));
});
