import { expect, it } from "vitest";
import { readLiveKitConfig, readPort } from "./config.ts";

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
    apiKey: "key",
    apiSecret: "secret",
  });
});

it.each(Object.keys(liveKitEnv))("requires %s", (name) => {
  expect(() => readLiveKitConfig({ ...liveKitEnv, [name]: undefined })).toThrow(
    name,
  );
  expect(() => readLiveKitConfig({ ...liveKitEnv, [name]: "" })).toThrow(name);
});
