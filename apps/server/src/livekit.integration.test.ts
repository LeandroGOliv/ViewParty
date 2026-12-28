import { randomInt, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { RoomServiceClient, TokenVerifier } from "livekit-server-sdk";
import { expect, it } from "vitest";
import { readLiveKitConfig } from "./config.ts";
import { createLiveKit } from "./livekit.ts";

process.loadEnvFile(
  fileURLToPath(new URL("../../../.env.example", import.meta.url)),
);
const config = readLiveKitConfig(process.env);
const limits = { maxParticipants: 6, expirySeconds: 1800, maxSeconds: 14_400 };
const liveKit = createLiveKit(config, limits);

// LiveKit answers here with the same checks it applies when a browser joins.
async function tryToJoin(token: string) {
  const url = new URL("/rtc/validate", config.url.replace(/^ws/, "http"));
  url.searchParams.set("access_token", token);
  return (await fetch(url)).status;
}

async function tokenFrom(source: typeof liveKit, code: string) {
  const person = { identity: "ana", nickname: "Ana" };
  return (await source.createAccess(code, person)).token;
}

it("creates a room that can be found and joined", async () => {
  const code = randomUUID();
  await liveKit.createRoom(code, null);

  expect(await liveKit.getRoom(code)).toEqual({
    identities: [],
    maxParticipants: 6,
    passwordHash: null,
    closesAt: expect.any(Number),
  });
  expect(await tryToJoin(await tokenFrom(liveKit, code))).toBe(200);
});

it("refuses to join a room that was not created", async () => {
  const code = randomUUID();

  expect(await tryToJoin(await tokenFrom(liveKit, code))).toBe(404);
  expect(await liveKit.getRoom(code)).toBeNull();
});

it("refuses a token signed with another secret", async () => {
  const code = randomUUID();
  await liveKit.createRoom(code, null);
  const stranger = createLiveKit(
    { ...config, apiSecret: "x".repeat(32) },
    limits,
  );

  expect(await tryToJoin(await tokenFrom(stranger, code))).toBe(401);
});

it("creates a room with the configured limits", async () => {
  const code = randomUUID();
  // Tells this room from the others that are open.
  const expirySeconds = 45 + randomInt(1000);
  await createLiveKit(config, {
    ...limits,
    maxParticipants: 3,
    expirySeconds,
  }).createRoom(code, null);

  const all = await new RoomServiceClient(
    config.url.replace(/^ws/, "http"),
    config.apiKey,
    config.apiSecret,
  ).listRooms();
  const room = all.find(({ emptyTimeout }) => emptyTimeout === expirySeconds);

  expect(room).toMatchObject({
    maxParticipants: 3,
    departureTimeout: expirySeconds,
  });
  // LiveKit writes the names of the rooms in its logs.
  expect(all.map(({ name }) => name)).not.toContain(code);
});

it("gives access to one room only, and never to a microphone", async () => {
  const code = randomUUID();

  const access = await liveKit.createAccess(code, {
    identity: "ana",
    nickname: "Ana",
  });

  expect(access.url).toBe(config.url);
  const { name, sub, video } = await new TokenVerifier(
    config.apiKey,
    config.apiSecret,
  ).verify(access.token);
  expect({ name, sub }).toEqual({ name: "Ana", sub: "ana" });
  expect(video).toEqual({
    roomJoin: true,
    room: expect.not.stringContaining(code),
    canPublishData: false,
    canPublishSources: ["camera", "screen_share", "screen_share_audio"],
  });
});

it("keeps the hash of the password with the room", async () => {
  const code = randomUUID();
  await liveKit.createRoom(code, "a-hash");

  expect(await liveKit.getRoom(code)).toMatchObject({ passwordHash: "a-hash" });
});

it("closes only the rooms that lasted too long, even with other limits now", async () => {
  const short = randomUUID();
  const long = randomUUID();
  const start = Date.now();
  await createLiveKit(config, { ...limits, maxSeconds: 1 }).createRoom(
    short,
    null,
  );
  await liveKit.createRoom(long, null);
  // LiveKit keeps the creation in whole seconds.
  const closesAt = (await liveKit.getRoom(long))?.closesAt ?? 0;
  expect(Math.abs(closesAt - start - 14_400_000)).toBeLessThan(2000);

  await expect
    .poll(
      async () => {
        await liveKit.closeOldRooms();
        return liveKit.getRoom(short);
      },
      { timeout: 5000 },
    )
    .toBeNull();
  expect(await liveKit.getRoom(long)).not.toBeNull();
});
