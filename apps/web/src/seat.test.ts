import { afterEach, expect, it, vi } from "vitest";
import {
  createSeat,
  forgetSeat,
  holdSeat,
  recallSeat,
  rememberSeat,
} from "./seat.ts";

afterEach(() => {
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("creates secrets that the server accepts and that never repeat", () => {
  const seats = Array.from({ length: 50 }, createSeat);

  for (const seat of seats) expect(seat).toMatch(/^[\w-]{22,64}$/);
  expect(new Set(seats).size).toBe(50);
});

it("remembers the seat of one room", () => {
  rememberSeat({ code: "abc", seat: "secret", nickname: "Ana" });

  expect(recallSeat("abc")).toEqual({
    code: "abc",
    seat: "secret",
    nickname: "Ana",
  });
  expect(recallSeat("other")).toBeNull();

  forgetSeat();
  expect(recallSeat("abc")).toBeNull();
});

it("ignores what it cannot read", () => {
  sessionStorage.setItem("viewparty:seat", "{");
  expect(recallSeat("abc")).toBeNull();

  sessionStorage.setItem("viewparty:seat", '{"code":"abc"}');
  expect(recallSeat("abc")).toBeNull();

  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("denied", "SecurityError");
  });
  expect(recallSeat("abc")).toBeNull();
});

it("holds a seat until it is released", async () => {
  let held = false;
  vi.stubGlobal("navigator", {
    locks: {
      request: async (
        _name: string,
        _options: unknown,
        hold: () => Promise<void>,
      ) => {
        held = true;
        await hold();
        held = false;
      },
    },
  });

  const release = await holdSeat("secret");
  expect(held).toBe(true);

  release?.();
  await vi.waitFor(() => expect(held).toBe(false));
});

it("does not hold a seat that another tab is using", async () => {
  vi.stubGlobal("navigator", {
    locks: {
      request: () => Promise.reject(new DOMException("late", "TimeoutError")),
    },
  });

  expect(await holdSeat("secret")).toBeNull();
});

it("holds any seat when the browser has no locks", async () => {
  vi.stubGlobal("navigator", {});

  expect(await holdSeat("secret")).toBeTypeOf("function");
});
