import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { matchesGlob } from "node:path/posix";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) =>
  readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

/** The list that the guide says to paste in Coolify. */
const watchPaths =
  read("docs/production.md")
    .match(/\*Watch paths\*[^`]*```text\n([\s\S]*?)```/)?.[1]
    .trim()
    .split(/\s+/) ?? [];

/** The rule of Coolify: the last line that matches a file decides. */
const deploys = (file) => {
  const line = watchPaths.findLast((path) =>
    matchesGlob(file, path.replace("!", "")),
  );
  return line !== undefined && !line.startsWith("!");
};

const isTest = (file) =>
  /\.test\.tsx?$|\/fake-room\.ts$|\/ui-test\.(html|tsx)$/.test(file);

const files = execFileSync("git", ["ls-files"], { cwd: root, encoding: "utf8" })
  .trim()
  .split("\n");

test("a change in anything that goes into the image of the app deploys it", () => {
  const allowed = read(".dockerignore")
    .split("\n")
    .filter((line) => line.startsWith("!"))
    .map((line) => line.slice(1).trim());
  const inImage = files.filter(
    (file) =>
      allowed.some((path) => file === path || file.startsWith(`${path}/`)) &&
      !isTest(file),
  );

  assert.ok(inImage.length > 50);
  for (const file of [
    ...inImage,
    ".dockerignore",
    "Dockerfile",
    "compose.app.yaml",
  ]) {
    assert.ok(deploys(file), `${file} should deploy the app`);
  }
});

test("a change only in documentation, tests or LiveKit deploys nothing", () => {
  const others = files.filter(
    (file) =>
      isTest(file) ||
      file.endsWith(".md") ||
      /^(\.github|docs|infra|scripts)\//.test(file) ||
      (file.startsWith("e2e/") && file !== "e2e/package.json"),
  );

  assert.ok(watchPaths.length > 0, "the guide has no list");
  for (const file of [...others, "compose.livekit.yaml", "compose.yaml"]) {
    assert.ok(!deploys(file), `${file} should not deploy the app`);
  }
});
