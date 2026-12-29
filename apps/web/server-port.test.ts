import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { readServerPort } from "./server-port.ts";

function folderWith(files: Record<string, string>) {
  const folder = mkdtempSync(join(tmpdir(), "viewparty-port-"));
  onTestFinished(() => rmSync(folder, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

it("uses the default port of the server when there is no PORT", () => {
  expect(readServerPort(folderWith({}), {})).toBe(3000);
  expect(readServerPort(folderWith({ ".env": "OTHER=1" }), {})).toBe(3000);
});

it("reads PORT from .env", () => {
  expect(readServerPort(folderWith({ ".env": "PORT=4000" }), {})).toBe(4000);
});

it("prefers the environment, as the server does", () => {
  const folder = folderWith({ ".env": "PORT=4000" });
  expect(readServerPort(folder, { PORT: "5000" })).toBe(5000);
  expect(readServerPort(folder, { PORT: "" })).toBe(3000);
});

it("ignores the files that only Vite knows", () => {
  const folder = folderWith({
    ".env": "PORT=4000",
    ".env.local": "PORT=5000",
    ".env.development": "PORT=6000",
  });
  expect(readServerPort(folder, {})).toBe(4000);
});

it("says which variable is wrong, and its value", () => {
  const folder = folderWith({ ".env": "PORT=abc" });
  expect(() => readServerPort(folder, {})).toThrow(/PORT.*"abc"/);
});
