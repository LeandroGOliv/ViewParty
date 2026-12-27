// Compares the codecs of a screen. How to use it: docs/measuring-codecs.md.
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  type Browser,
  chromium,
  expect,
  type Page,
  test,
} from "@playwright/test";
import {
  createRoom,
  enter,
  measureSending,
  people,
  screenOf,
  share,
} from "../app.ts";
import { keepInFront } from "./front.ts";
import { average, watchLoad } from "./load.ts";

// "rehearsal": nothing appears on the screen, and the numbers mean nothing.
// "scene": the scene of this folder. "game": a game that the person opened.
const MODE = process.env.MEASURE_MODE ?? "rehearsal";
const REHEARSAL = MODE === "rehearsal";
const ROUNDS = Number(process.env.MEASURE_ROUNDS ?? (REHEARSAL ? 1 : 3));
const SECONDS = Number(process.env.MEASURE_SECONDS ?? (REHEARSAL ? 3 : 20));
// Browsers take about 15 seconds to reach the bitrate that was asked.
const SETTLE_SECONDS = REHEARSAL ? 2 : 30;
const SAMPLES = REHEARSAL ? 2 : 8;
// The first one is the scene alone.
const CODECS = (process.env.MEASURE_CODECS ?? "none,vp8,h264,vp9,av1").split(
  ",",
);
// Pictures per second of the scene. 0 is without a limit.
const LIMIT = Number(process.env.MEASURE_LIMIT ?? 0);
const SCENE = new URL("scene.html", import.meta.url);

type Result = Record<string, string | number | boolean | undefined>;

test("measures the codecs", async ({ baseURL }) => {
  test.setTimeout(0);
  const results: Result[] = [];
  const scene = MODE === "game" ? undefined : await openScene();
  const compare = await openScene({ hidden: true });

  for (let round = 1; round <= ROUNDS; round++) {
    // Each round starts at another codec, so that heat does not favor any of them.
    for (const index of CODECS.keys()) {
      const codec = CODECS[(index + round - 1) % CODECS.length] ?? "none";
      const result = await measure(codec, baseURL ?? "", scene, compare);
      results.push({ round, codec, ...result });
      console.log(JSON.stringify(results.at(-1)));
    }
  }

  const folder = new URL("results/", import.meta.url);
  await mkdir(folder, { recursive: true });
  const name = `${MODE}-${new Date().toISOString().replaceAll(":", "-")}.json`;
  await writeFile(new URL(name, folder), JSON.stringify(results, null, 2));
  console.table(summarize(results));
  await scene?.context().browser()?.close();
  await compare.context().browser()?.close();
});

async function measure(
  codec: string,
  baseURL: string,
  scene: Page | undefined,
  compare: Page,
): Promise<Result> {
  if (codec === "none") {
    await wait(SETTLE_SECONDS / 3);
    const watching = await watch(scene);
    await wait(SECONDS);
    return watching();
  }

  const browsers: Browser[] = [];
  try {
    const open = async (hidden: boolean) => {
      const browser = await launch(hidden, [
        // Out of sight, or it would cover the scene.
        "--window-position=5000,0",
        // Chooses the whole screen by itself.
        "--use-fake-ui-for-media-stream",
      ]);
      browsers.push(browser);
      const page = await browser.newPage({
        baseURL,
        viewport: { width: 1920, height: 1080 },
      });
      await measureSending(page);
      return page;
    };
    const code = await createRoom();
    const viewer = await open(true);
    await enter(viewer, code, "Bia");
    await expect(people(viewer)).toHaveCount(1);
    const streamer = await open(REHEARSAL);
    await streamer.addInitScript(
      (codec) => localStorage.setItem("viewparty:codec", codec),
      codec,
    );
    if (REHEARSAL) await shareSceneWithoutScreen(streamer);
    await enter(streamer, code, "Ana");
    await expect(people(streamer)).not.toHaveCount(0);
    await share(streamer);
    await scene?.bringToFront();

    const video = screenOf(viewer, "Ana").locator("video");
    await expect(video).toBeVisible();
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.videoHeight), {
        timeout: 60_000,
      })
      .toBeGreaterThan(REHEARSAL ? 0 : 1000);
    await wait(SETTLE_SECONDS);

    const watching = await watch(scene);
    const captureBefore = await readVideo(streamer, "media-source");
    const sentBefore = await readVideo(streamer, "outbound-rtp");
    const receivedBefore = await readVideo(viewer, "inbound-rtp");
    const pictures = await viewer.evaluate(countPictures, SECONDS * 1000);
    const capture = await readVideo(streamer, "media-source");
    const sent = await readVideo(streamer, "outbound-rtp");
    const received = await readVideo(viewer, "inbound-rtp");
    const load = watching();

    const samples = await viewer.evaluate(takeSamples, SAMPLES);
    const sharpness: number[] = [];
    if (scene) {
      for (const { number, picture } of samples) {
        sharpness.push(
          await compare.evaluate(
            ([number, picture]) =>
              Reflect.get(window, "compare")(number, picture),
            [number, picture] as const,
          ),
        );
      }
    }
    const growth = (now: Stats, before: Stats, field: string) =>
      Number(now[field] ?? 0) - Number(before[field] ?? 0);
    return {
      ...(await load),
      encoderName: String(sent.encoderImplementation),
      hardware: Boolean(sent.powerEfficientEncoder),
      decoderName: String(received.decoderImplementation),
      capturedPerSecond: growth(capture, captureBefore, "frames") / SECONDS,
      sentHeight: Number(sent.frameHeight),
      sentPerSecond: growth(sent, sentBefore, "framesEncoded") / SECONDS,
      megabits: (growth(sent, sentBefore, "bytesSent") * 8) / 1e6 / SECONDS,
      limitedBy: String(sent.qualityLimitationReason),
      receivedHeight: samples[0]?.height,
      receivedPerSecond:
        growth(received, receivedBefore, "framesDecoded") / SECONDS,
      dropped: growth(received, receivedBefore, "framesDropped"),
      freezes: growth(received, receivedBefore, "freezeCount"),
      // In the scene, how many different pictures reached the eyes of who watches.
      shownPerSecond: pictures.shown / SECONDS,
      longestGapMs: pictures.longestGap,
      sharpness: average(sharpness),
      sharpnessByBrowser: readSharpness(sent, sentBefore),
    };
  } finally {
    for (const browser of browsers) await browser.close();
  }
}

/** The scene inside the page takes the place of the screen of the computer. */
async function shareSceneWithoutScreen(page: Page) {
  await page.route("**/scene.html*", (route) =>
    route.fulfill({ path: fileURLToPath(SCENE) }),
  );
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const frame = document.createElement("iframe");
      frame.src = "/scene.html?steps=4";
      frame.style.cssText = "position:fixed;width:192px;height:108px";
      document.body.append(frame);
      await new Promise((resolve) => frame.addEventListener("load", resolve));
      Reflect.get(frame.contentWindow ?? window, "play")();
      const canvas = frame.contentDocument?.querySelector("canvas");
      if (!canvas) throw new Error("no canvas");
      return canvas.captureStream(60);
    };
  });
}

function launch(hidden: boolean, args: string[] = []) {
  return chromium.launch({
    channel: "chrome",
    headless: hidden,
    args: [
      // Whoever is near the computer should hear nothing.
      "--mute-audio",
      "--autoplay-policy=no-user-gesture-required",
      // What is behind the scene would stop.
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
      ...(hidden ? ["--enable-gpu", "--use-angle=d3d11"] : []),
      ...args,
    ],
  });
}

async function openScene({ hidden = REHEARSAL } = {}): Promise<Page> {
  const browser = await launch(hidden, [
    "--disable-frame-rate-limit",
    "--disable-gpu-vsync",
  ]);
  const page = await browser.newPage(
    hidden ? { viewport: { width: 1920, height: 1080 } } : { viewport: null },
  );
  const load = REHEARSAL ? "?steps=4" : `?threads=4&limit=${LIMIT}`;
  await page.goto(new URL(load, SCENE).href);
  if (hidden && !REHEARSAL) return page;
  if (!hidden) {
    const session = await page.context().newCDPSession(page);
    const { windowId } = await session.send("Browser.getWindowForTarget");
    await session.send("Browser.setWindowBounds", {
      windowId,
      bounds: { windowState: "fullscreen" },
    });
    await expect.poll(() => page.evaluate(() => innerHeight)).toBe(1080);
    keepInFront("ViewParty scene - Google Chrome");
  }
  await page.evaluate(() => Reflect.get(window, "play")());
  return page;
}

/** The computer, and the scene as who plays it sees it. */
async function watch(scene: Page | undefined) {
  const take = (): Promise<number[]> | undefined =>
    scene?.evaluate(() => Reflect.get(window, "takeDurations")());
  await take();
  const stop = watchLoad();
  return async () => {
    const load = stop();
    const durations = (await take()) ?? [];
    durations.sort((one, other) => other - one);
    // The slowest hundredth is what is felt as stutter.
    const worst = durations.slice(0, Math.ceil(durations.length / 100));
    return {
      ...load,
      gamePerSecond: perSecond(durations),
      gameWorstPerSecond: perSecond(worst),
    };
  };
}

const perSecond = (durations: number[]) => {
  const duration = average(durations);
  return duration && 1000 / duration;
};

type Stats = Record<string, unknown>;

/** The largest version of the only video. */
async function readVideo(page: Page, type: string): Promise<Stats> {
  const all = await page.evaluate(async (type) => {
    const found: Stats[] = [];
    const connections: RTCPeerConnection[] = Reflect.get(window, "connections");
    for (const connection of connections) {
      for (const stats of (await connection.getStats()).values()) {
        if (stats.type === type && stats.kind === "video") found.push(stats);
      }
    }
    return found;
  }, type);
  all.sort((a, b) => Number(b.frameHeight ?? 0) - Number(a.frameHeight ?? 0));
  if (!all[0]) throw new Error(`no ${type}`);
  return all[0];
}

/** Runs in the page of who watches. */
async function countPictures(milliseconds: number) {
  const video = document.querySelector("video");
  if (!video) throw new Error("no video");
  const blocks = new OffscreenCanvas(24, 1).getContext("2d", {
    willReadFrequently: true,
  });
  if (!blocks) throw new Error("no canvas");
  const seen = new Set<number>();
  let longestGap = 0;
  let last = performance.now();
  const end = last + milliseconds;
  while (last < end) {
    await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
    const scale = video.videoWidth / 1920;
    blocks.drawImage(video, 0, 4 * scale, 384 * scale, 8 * scale, 0, 0, 24, 1);
    const { data } = blocks.getImageData(0, 0, 24, 1);
    let number = 0;
    for (let bit = 0; bit < 24; bit++) {
      if ((data[bit * 4] ?? 0) > 127) number |= 1 << bit;
    }
    const now = performance.now();
    if (!seen.has(number)) {
      longestGap = Math.max(longestGap, now - last);
      last = now;
      seen.add(number);
    } else if (now > end) break;
  }
  return { shown: seen.size, longestGap };
}

/** Runs in the page of who watches. */
async function takeSamples(count: number) {
  const video = document.querySelector("video");
  if (!video) throw new Error("no video");
  const samples: { number: number; height: number; picture: string }[] = [];
  for (let index = 0; index < count; index++) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await new Promise((resolve) => video.requestVideoFrameCallback(resolve));
    const canvas = document.createElement("canvas");
    canvas.width = 1920;
    canvas.height = 1080;
    const context = canvas.getContext("2d");
    context?.drawImage(video, 0, 0, 1920, 1080);
    let number = 0;
    for (let bit = 0; bit < 24; bit++) {
      const [light = 0] =
        context?.getImageData(bit * 16 + 8, 8, 1, 1).data ?? [];
      if (light > 127) number |= 1 << bit;
    }
    samples.push({
      number,
      height: video.videoHeight,
      picture: canvas.toDataURL("image/png"),
    });
  }
  return samples;
}

/** Of the pictures that the encoder made, where the browser measures it. */
function readSharpness(now: Stats, before: Stats): number | undefined {
  const sum = (stats: Stats) =>
    (stats.psnrSum as { y: number } | undefined)?.y ?? 0;
  const count =
    Number(now.psnrMeasurements ?? 0) - Number(before.psnrMeasurements ?? 0);
  return count > 0 ? (sum(now) - sum(before)) / count : undefined;
}

/** The average of the rounds. */
function summarize(results: Result[]) {
  return CODECS.map((codec) => {
    const rounds = results.filter((result) => result.codec === codec);
    const row: Result = { codec };
    for (const field of Object.keys(rounds[0] ?? {})) {
      const values = rounds.map((result) => result[field]);
      const numbers = values.filter((value) => typeof value === "number");
      if (field === "round" || field === "codec") continue;
      row[field] =
        numbers.length > 0
          ? Math.round((average(numbers) ?? 0) * 10) / 10
          : [...new Set(values)].join(" / ");
    }
    return row;
  });
}

const wait = (seconds: number) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));
