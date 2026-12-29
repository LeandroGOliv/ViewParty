import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const livekitImage = (path) =>
  read(path).match(/image: (livekit\/livekit-server:\S+)/)?.[1];

test("production runs the LiveKit that development and CI test", () => {
  assert.ok(livekitImage("../compose.yaml"));
  assert.equal(
    livekitImage("../compose.livekit.yaml"),
    livekitImage("../compose.yaml"),
  );
});

test("production has no default secrets", () => {
  const files = read("../compose.app.yaml") + read("../compose.livekit.yaml");
  for (const name of [
    "GROUP_PASSWORD",
    "LIVEKIT_API_KEY",
    "LIVEKIT_API_SECRET",
  ]) {
    assert.match(files, new RegExp(`\\$\\{${name}:\\?\\}`));
    assert.doesNotMatch(files, new RegExp(`\\$\\{${name}(:?-|\\})`));
  }
});

test("the proxy for trying production uses only the address of this computer", () => {
  // Some machines of GitHub already have a program on the port 443 of 127.0.0.2.
  const [, ports] =
    read("../infra/production.local.yaml").match(/ports:\n((?: +- .*\n)+)/) ??
    [];
  assert.deepEqual(ports?.match(/"[^"]+"/g), [
    '"127.0.0.1:80:80"',
    '"127.0.0.1:443:443"',
  ]);
});
