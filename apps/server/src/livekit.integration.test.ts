import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { RoomServiceClient } from "livekit-server-sdk";
import { expect, it } from "vitest";
import { readLiveKitConfig } from "./config.ts";
import { createLiveKit } from "./livekit.ts";

process.loadEnvFile(
  fileURLToPath(new URL("../../../.env.example", import.meta.url)),
);
const config = readLiveKitConfig(process.env);
const limits = { maxParticipants: 6, expirySeconds: 1800 };
const liveKit = createLiveKit(config, limits);

// LiveKit answers here with the same checks it applies when a browser joins.
async function tryToJoin(token: string) {
  const url = new URL("/rtc/validate", config.url.replace(/^ws/, "http"));
  url.searchParams.set("access_token", token);
  return (await fetch(url)).status;
}

it("creates a room that can be found and joined", async () => {
  const code = randomUUID();
  await liveKit.createRoom(code);

  expect(await liveKit.roomExists(code)).toBe(true);
  expect(await tryToJoin(await liveKit.createToken(code, "ana"))).toBe(200);
});

it("refuses to join a room that was not created", async () => {
  const code = randomUUID();

  expect(await tryToJoin(await liveKit.createToken(code, "ana"))).toBe(404);
  expect(await liveKit.roomExists(code)).toBe(false);
});

it("refuses a token signed with another secret", async () => {
  const code = randomUUID();
  await liveKit.createRoom(code);
  const stranger = createLiveKit(
    { ...config, apiSecret: "x".repeat(32) },
    limits,
  );

  expect(await tryToJoin(await stranger.createToken(code, "ana"))).toBe(401);
});

it("creates a room with the configured limits", async () => {
  const code = randomUUID();
  await createLiveKit(config, {
    maxParticipants: 3,
    expirySeconds: 45,
  }).createRoom(code);

  const [room] = await new RoomServiceClient(
    config.url.replace(/^ws/, "http"),
    config.apiKey,
    config.apiSecret,
  ).listRooms([code]);

  expect(room).toMatchObject({
    maxParticipants: 3,
    emptyTimeout: 45,
    departureTimeout: 45,
  });
});
