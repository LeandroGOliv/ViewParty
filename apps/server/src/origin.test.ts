import { expect, it } from "vitest";
import { findOrigin } from "./origin.ts";

it("is the address of the connection without a proxy, whatever the header says", () => {
  expect(findOrigin("203.0.113.5", "198.51.100.1", false)).toBe("203.0.113.5");
});

it("is what the proxy added behind it", () => {
  expect(findOrigin("10.0.0.2", "203.0.113.5", true)).toBe("203.0.113.5");
});

it("ignores what the visitor wrote before the proxy", () => {
  expect(findOrigin("10.0.0.2", "198.51.100.1, 203.0.113.5", true)).toBe(
    "203.0.113.5",
  );
});

it("falls back to the connection when the proxy says nothing", () => {
  expect(findOrigin("10.0.0.2", undefined, true)).toBe("10.0.0.2");
  expect(findOrigin(undefined, undefined, true)).toBe("unknown");
});
