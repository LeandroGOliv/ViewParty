import { expect, type Page } from "@playwright/test";
import {
  cameraOf,
  createRoom,
  enter,
  expectToPlay,
  join,
  newPerson,
  people,
  screenOf,
  share,
  test,
} from "./app.ts";

/** Keeps every capture that the page gets, and can hold the answer to the request. */
async function watchCaptures(page: Page) {
  await page.addInitScript(() => {
    const tracks: MediaStreamTrack[] = [];
    let open = () => {};
    let gate = Promise.resolve();
    Object.assign(window, {
      captures: tracks,
      holdCaptures: () => {
        gate = new Promise((resolve) => {
          open = resolve;
        });
      },
      allowCaptures: () => open(),
    });
    const devices = navigator.mediaDevices;
    for (const name of ["getUserMedia", "getDisplayMedia"] as const) {
      const original = devices[name].bind(devices);
      devices[name] = async (options) => {
        await gate;
        const stream = await original(options);
        tracks.push(...stream.getTracks());
        return stream;
      };
    }
  });
}

const call = (page: Page, name: string) =>
  page.evaluate((name) => Reflect.get(window, name)(), name);

const captures = (page: Page) =>
  page.evaluate(() =>
    (Reflect.get(window, "captures") as MediaStreamTrack[]).map(
      ({ readyState }) => readyState,
    ),
  );

async function expectAllToEnd(page: Page, atLeast: number) {
  await expect
    .poll(async () => (await captures(page)).length)
    .toBeGreaterThanOrEqual(atLeast);
  await expect
    .poll(async () => (await captures(page)).includes("live"))
    .toBe(false);
}

async function showEverything(page: Page) {
  await share(page);
  await page.getByRole("button", { name: "Ligar câmera" }).click();
  await expectToPlay(screenOf(page, "Ana"));
  await expectToPlay(cameraOf(page, "Ana"));
  expect(await captures(page)).toContain("live");
}

test("leaving stops the camera and the screen", async ({ page }) => {
  await watchCaptures(page);
  await enter(page, await createRoom(), "Ana");
  await showEverything(page);

  await page.getByRole("button", { name: "Sair" }).click();

  await expect(page.getByText("Você saiu da sala")).toBeVisible();
  await expectAllToEnd(page, 2);
});

test("a room that closes stops the camera and the screen", async ({ page }) => {
  test.setTimeout(60_000);
  await watchCaptures(page);
  await enter(page, await createRoom({ maxSeconds: 12 }), "Ana");
  await showEverything(page);

  await expect(page.getByText("O tempo desta sala acabou")).toBeVisible({
    timeout: 40_000,
  });
  await expectAllToEnd(page, 2);
});

for (const [what, ask] of [
  [
    "camera",
    (page: Page) => page.getByRole("button", { name: "Ligar câmera" }).click(),
  ],
  ["screen", share],
] as const) {
  test(`a ${what} allowed after leaving does not stay on`, async ({ page }) => {
    await watchCaptures(page);
    await enter(page, await createRoom(), "Ana");
    await expect(people(page)).toHaveCount(1);
    await call(page, "holdCaptures");
    await ask(page);

    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page.getByText("Você saiu da sala")).toBeVisible();
    await call(page, "allowCaptures");

    await expectAllToEnd(page, 1);
  });
}

test("participants do not see the address of each other", async ({
  browser,
}) => {
  const code = await createRoom();
  const ana = await join(browser, code, "Ana");
  await share(ana);

  const bia = await newPerson(browser);
  await bia.addInitScript(() => {
    const connections: RTCPeerConnection[] = [];
    Object.assign(window, { connections });
    const Original = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Original {
      constructor(configuration?: RTCConfiguration) {
        super(configuration);
        connections.push(this);
      }
    };
  });
  await enter(bia, code, "Bia");
  await expectToPlay(screenOf(bia, "Ana"));

  const ports = await bia.evaluate(async () => {
    const connections: RTCPeerConnection[] = Reflect.get(window, "connections");
    const found: number[] = [];
    for (const connection of connections) {
      for (const report of (await connection.getStats()).values()) {
        if (report.type === "remote-candidate") found.push(report.port);
      }
    }
    return found;
  });
  // Only LiveKit, on its own ports, and never another browser.
  expect(ports.length).toBeGreaterThan(0);
  expect(ports.filter((port) => ![7881, 7882, 443].includes(port))).toEqual([]);
});
