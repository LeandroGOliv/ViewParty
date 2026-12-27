import { expect, it } from "vitest";
import { readPort } from "./config.ts";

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
