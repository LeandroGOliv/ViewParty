import { fileURLToPath } from "node:url";
import { defineConfig, devices, type Project } from "@playwright/test";

// Their own ports, so that the tests never use something else already running.
const PORT = 5174;
const SERVER_PORT = 3001;

process.loadEnvFile(fileURLToPath(new URL("../.env.example", import.meta.url)));

/** The address of the production setup, when it is what is tested. See scripts/production.mjs. */
const PRODUCTION = process.env.E2E_PRODUCTION;

/** The CI runs it in another machine, with what it needs from the system. */
const WITH_WEBKIT = !process.env.E2E_WITHOUT_WEBKIT;

const RUNS_ALONE = /@alone/;
// What each person of the group needs, whatever their browser is.
const ANY_ENGINE = /@engines/;

const chromium = {
  ...devices["Desktop Chrome"],
  launchOptions: {
    args: [
      // Answers the camera and screen prompts by itself.
      "--use-fake-ui-for-media-stream",
      // Replaces cameras and screens with an animated test pattern.
      "--use-fake-device-for-media-stream=device-count=3",
      // The one of the production setup is known only by the computer that made it.
      ...(PRODUCTION ? ["--ignore-certificate-errors"] : []),
    ],
  },
};

/** Without video: this WebKit has no WebRTC on every system. */
const webkit: Project = {
  name: "webkit",
  testMatch: ["create-room.spec.ts", "ui.spec.ts"],
  grepInvert: /@video/,
  use: devices["iPhone 15"],
};

/** After everything, because it blocks who tests, stops services and reads all the logs. */
const production: Project = {
  name: "production",
  testMatch: "production.spec.ts",
  dependencies: ["alone"],
  workers: 1,
  fullyParallel: false,
  use: chromium,
};

export default defineConfig({
  testDir: ".",
  // The page of the basic components is not in the build.
  testIgnore: PRODUCTION ? "ui.spec.ts" : "production.spec.ts",
  fullyParallel: true,
  // Each test encodes and decodes video in several browsers, without a graphics card.
  workers: process.env.CI ? 2 : 4,
  // LiveKit tells the others about someone who is not streaming every 3 seconds only.
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: PRODUCTION ?? `http://localhost:${PORT}`,
    ignoreHTTPSErrors: Boolean(PRODUCTION),
    trace: "retain-on-failure",
    // Without it, looking for something that is missing takes the whole time of the test.
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: "chromium",
      grepInvert: [RUNS_ALONE, /@production/],
      use: chromium,
    },
    {
      name: "firefox",
      grep: ANY_ENGINE,
      use: {
        ...devices["Desktop Firefox"],
        launchOptions: {
          firefoxUserPrefs: {
            "media.autoplay.default": 0,
            "media.navigator.permission.disabled": true,
            "media.navigator.streams.fake": true,
            // Chromium is silent in tests, but Firefox plays on the speakers.
            "media.volume_scale": "0.0",
          },
        },
      },
    },
    ...(WITH_WEBKIT ? [webkit] : []),
    {
      // After the others and one at a time. Many videos at once leave none for the other
      // tests, and browsers underestimate the network on a busy computer.
      name: "alone",
      grep: RUNS_ALONE,
      dependencies: ["chromium", "firefox", ...(WITH_WEBKIT ? ["webkit"] : [])],
      workers: 1,
      use: chromium,
    },
    ...(PRODUCTION ? [production] : []),
  ],
  webServer: PRODUCTION
    ? []
    : [
        {
          command: "node ../apps/server/src/index.ts",
          env: { PORT: String(SERVER_PORT) },
          url: `http://localhost:${SERVER_PORT}/api/health`,
          reuseExistingServer: false,
        },
        {
          // In IPv4: from a page in IPv6, Firefox finds no network on a computer without an IPv6
          // route, as in the CI. See https://bugzilla.mozilla.org/show_bug.cgi?id=2047344.
          command: `pnpm --filter @viewparty/web dev --host 127.0.0.1 --port ${PORT} --strictPort`,
          // Vite sends /api to this port.
          env: { PORT: String(SERVER_PORT) },
          url: `http://localhost:${PORT}`,
          reuseExistingServer: false,
        },
      ],
});
