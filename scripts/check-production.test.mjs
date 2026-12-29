import assert from "node:assert/strict";
import { createServer } from "node:net";
import { test } from "node:test";
import { isOpen, listChecks } from "./check-production.mjs";

test("tells an open port from a closed one", async () => {
  const server = createServer().listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();

  assert.equal(await isOpen("127.0.0.1", port), true);
  await new Promise((resolve) => server.close(resolve));
  assert.equal(await isOpen("127.0.0.1", port), false);
});

test("covers the three names, and the port that administers LiveKit", () => {
  const names = listChecks("viewparty.example.com").map(([name]) => name);

  for (const host of ["", "livekit.", "turn."]) {
    assert.ok(names.includes(`certificado de ${host}viewparty.example.com`));
  }
  assert.ok(names.includes("porta 7880"));
});
