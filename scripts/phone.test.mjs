import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("only Compose chooses the address that LiveKit gives to browsers", () => {
  // The file wins over the option, and phones would be sent to themselves.
  assert.doesNotMatch(read("../infra/livekit.dev.yaml"), /^\s*node_ip:/m);
  assert.match(
    read("../compose.yaml"),
    /--node-ip \$\{LIVEKIT_NODE_IP:-127\.0\.0\.1\}/,
  );
});
