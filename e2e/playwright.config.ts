import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

// Their own ports, so that the tests never use something else already running.
const PORT = 5174;
const SERVER_PORT = 3001;

process.loadEnvFile(fileURLToPath(new URL("../.env.example", import.meta.url)));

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
    ],
  },
};

export default defineConfig({
  testDir: ".",
  fullyParallel: true,
  // Each test encodes and decodes video in several browsers, without a graphics card.
  workers: process.env.CI ? 2 : 4,
  // LiveKit tells the others about someone who is not streaming every 3 seconds only.
  expect: { timeout: 10_000 },
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    // Without it, looking for something that is missing takes the whole time of the test.
    actionTimeout: 15_000,
  },
  projects: [
    { name: "chromium", grepInvert: RUNS_ALONE, use: chromium },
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
            // On Linux, Firefox only reaches the LiveKit of the tests, on 127.0.0.1, when it
            // may use that address and does not hide its own.
            "media.peerconnection.ice.loopback": true,
            "media.peerconnection.ice.obfuscate_host_addresses": false,
            // Chromium is silent in tests, but Firefox plays on the speakers.
            "media.volume_scale": "0.0",
          },
        },
      },
    },
    {
      // Without video: this WebKit has no WebRTC on every system.
      name: "webkit",
      testMatch: ["create-room.spec.ts", "ui.spec.ts"],
      grepInvert: /@video/,
      use: devices["iPhone 15"],
    },
    {
      // After the others and one at a time. Many videos at once leave none for the other
      // tests, and browsers underestimate the network on a busy computer.
      name: "alone",
      grep: RUNS_ALONE,
      dependencies: ["chromium", "firefox", "webkit"],
      workers: 1,
      use: chromium,
    },
  ],
  webServer: [
    {
      command: "node ../apps/server/src/index.ts",
      env: { PORT: String(SERVER_PORT) },
      url: `http://localhost:${SERVER_PORT}/api/health`,
      reuseExistingServer: false,
    },
    {
      command: `pnpm --filter @viewparty/web dev --port ${PORT} --strictPort`,
      // Vite sends /api to this port.
      env: { PORT: String(SERVER_PORT) },
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
    },
  ],
});
