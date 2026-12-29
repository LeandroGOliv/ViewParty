import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { expect, it } from "vitest";
import {
  readBehindProxy,
  readGroupPassword,
  readLiveKitConfig,
  readPort,
  readRoomLimits,
} from "./config.ts";

it("uses port 3000 when PORT is absent or empty", () => {
  expect(readPort({})).toBe(3000);
  expect(readPort({ PORT: "" })).toBe(3000);
});

it("reads PORT", () => {
  expect(readPort({ PORT: "4000" })).toBe(4000);
});

it.each(["abc", "0", "65536", "30.5", "-1"])("rejects PORT=%s", (PORT) => {
  expect(() => readPort({ PORT })).toThrow(/PORT/);
});

const liveKitEnv = {
  LIVEKIT_URL: "ws://localhost:7880",
  LIVEKIT_API_KEY: "key",
  LIVEKIT_API_SECRET: "secret",
};

it("reads the LiveKit configuration", () => {
  expect(readLiveKitConfig(liveKitEnv)).toEqual({
    url: "ws://localhost:7880",
    apiUrl: "ws://localhost:7880",
    apiKey: "key",
    apiSecret: "secret",
  });
});

it("reads another address for the server itself, if there is one", () => {
  expect(
    readLiveKitConfig({
      ...liveKitEnv,
      LIVEKIT_URL: "wss://192.168.0.10:5173/livekit",
      LIVEKIT_API_URL: "ws://localhost:7880",
    }),
  ).toMatchObject({
    url: "wss://192.168.0.10:5173/livekit",
    apiUrl: "ws://localhost:7880",
  });
});

it.each(Object.keys(liveKitEnv))("requires %s", (name) => {
  expect(() => readLiveKitConfig({ ...liveKitEnv, [name]: undefined })).toThrow(
    name,
  );
  expect(() => readLiveKitConfig({ ...liveKitEnv, [name]: "" })).toThrow(name);
});

it("requires the group password", () => {
  expect(readGroupPassword({ GROUP_PASSWORD: "abc" })).toBe("abc");
  expect(() => readGroupPassword({})).toThrow("GROUP_PASSWORD");
  expect(() => readGroupPassword({ GROUP_PASSWORD: "" })).toThrow(
    "GROUP_PASSWORD",
  );
});

it("limits a room to 6 people, 30 empty minutes and 4 hours by default", () => {
  expect(readRoomLimits({})).toEqual({
    maxParticipants: 6,
    expirySeconds: 1800,
    maxSeconds: 14_400,
  });
});

it("reads the limits of a room", () => {
  expect(
    readRoomLimits({
      ROOM_MAX_PARTICIPANTS: "3",
      ROOM_EXPIRY_SECONDS: "5",
      ROOM_MAX_SECONDS: "60",
    }),
  ).toEqual({ maxParticipants: 3, expirySeconds: 5, maxSeconds: 60 });
});

it.each(["ROOM_MAX_PARTICIPANTS", "ROOM_EXPIRY_SECONDS", "ROOM_MAX_SECONDS"])(
  "rejects an invalid %s",
  (name) => {
    // LiveKit reads 0 as "no limit".
    for (const value of ["0", "-1", "1.5", "abc"]) {
      expect(() => readRoomLimits({ [name]: value })).toThrow(name);
    }
  },
);

const production = {
  NODE_ENV: "production",
  LIVEKIT_URL: "wss://livekit.example.com",
  LIVEKIT_API_KEY: "a-key",
  LIVEKIT_API_SECRET: "s".repeat(32),
};

it("accepts keys of its own in production", () => {
  expect(readLiveKitConfig(production)).toMatchObject({ apiKey: "a-key" });
});

it("refuses in production everything that .env.example makes public", () => {
  const example = parseEnv(
    readFileSync(new URL("../../../.env.example", import.meta.url), "utf8"),
  );
  for (const name of ["LIVEKIT_API_KEY", "LIVEKIT_API_SECRET"]) {
    expect(() =>
      readLiveKitConfig({ ...production, [name]: example[name] }),
    ).toThrow(name);
  }
  expect(() =>
    readGroupPassword({
      NODE_ENV: "production",
      GROUP_PASSWORD: example.GROUP_PASSWORD,
    }),
  ).toThrow("GROUP_PASSWORD");
  expect(readLiveKitConfig(example)).toMatchObject({ apiKey: "devkey" });
});

it("refuses a short secret in production", () => {
  expect(() =>
    readLiveKitConfig({ ...production, LIVEKIT_API_SECRET: "s".repeat(31) }),
  ).toThrow("LIVEKIT_API_SECRET");
});

it("trusts a proxy only when told to", () => {
  expect(readBehindProxy({})).toBe(false);
  expect(readBehindProxy({ BEHIND_PROXY: "false" })).toBe(false);
  expect(readBehindProxy({ BEHIND_PROXY: "true" })).toBe(true);
  expect(() => readBehindProxy({ BEHIND_PROXY: "yes" })).toThrow(
    "BEHIND_PROXY",
  );
});
