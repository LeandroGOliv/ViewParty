import { defineConfig } from "@playwright/test";
import config from "./playwright.config.ts";

export default defineConfig({
  webServer: config.webServer ?? [],
  use: { baseURL: config.use?.baseURL ?? "", actionTimeout: 15_000 },
  expect: { timeout: 20_000 },
  testDir: "measure",
  testMatch: "codecs.ts",
  workers: 1,
  reporter: "line",
});
