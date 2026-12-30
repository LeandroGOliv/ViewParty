import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const workflow = read(".github/workflows/ci.yml");

test("the image with WebKit has the version of Playwright that is installed", () => {
  const installed = read("pnpm-lock.yaml").match(
    /'@playwright\/test@([\d.]+)':/,
  )?.[1];
  const image = workflow.match(/mcr\.microsoft\.com\/playwright:v([\d.]+)-/);

  assert.ok(installed);
  assert.equal(image?.[1], installed);
});
