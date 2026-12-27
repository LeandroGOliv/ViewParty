import { defineConfig, devices } from "@playwright/test";

const PORT = 5174;

export default defineConfig({
  testDir: ".",
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: {
          args: [
            // Answers the camera and screen prompts by itself.
            "--use-fake-ui-for-media-stream",
            // Replaces cameras and screens with an animated test pattern.
            "--use-fake-device-for-media-stream",
          ],
        },
      },
    },
  ],
  webServer: {
    // Its own port, so that it never tests something else already running.
    command: `pnpm --filter @viewparty/web dev --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/video-test.html`,
    reuseExistingServer: false,
  },
});
