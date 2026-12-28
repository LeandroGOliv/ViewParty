import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";

// Their own ports, so that the tests never use something else already running.
const PORT = 5174;
const SERVER_PORT = 3001;

process.loadEnvFile(fileURLToPath(new URL("../.env.example", import.meta.url)));

const RUNS_ALONE = /@alone/;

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
      // After the others and one at a time. Many videos at once leave none for the other
      // tests, and browsers underestimate the network on a busy computer.
      name: "alone",
      grep: RUNS_ALONE,
      dependencies: ["chromium"],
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
