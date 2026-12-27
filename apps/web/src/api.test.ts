import { afterEach, expect, it, vi } from "vitest";
import { createRoom } from "./api.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubFetch(respond: typeof fetch) {
  const stub = vi.fn(respond);
  vi.stubGlobal("fetch", stub);
  return stub;
}

it("sends the password in the body, never in the address", async () => {
  const stub = stubFetch(async () =>
    Response.json({ code: "abc" }, { status: 201 }),
  );

  expect(await createRoom("senha")).toEqual({ status: "created", code: "abc" });
  const [address, init] = stub.mock.calls[0] ?? [];
  expect(address).toBe("/api/rooms");
  expect(init?.body).toBe('{"password":"senha"}');
});

it("recognizes a wrong password", async () => {
  stubFetch(async () =>
    Response.json({ error: "wrong_password" }, { status: 401 }),
  );

  expect(await createRoom("senha")).toEqual({ status: "wrong_password" });
});

it("says how many minutes a block still takes", async () => {
  stubFetch(async () =>
    Response.json(
      { error: "too_many_attempts", retryAfterSeconds: 61 },
      { status: 429 },
    ),
  );

  expect(await createRoom("senha")).toEqual({
    status: "too_many_attempts",
    minutes: 2,
  });
});

it.each<[string, typeof fetch]>([
  ["the proxy answers 500", async () => new Response("", { status: 500 })],
  [
    "LiveKit is down",
    async () => Response.json({ error: "unavailable" }, { status: 503 }),
  ],
  [
    "the answer is not JSON",
    async () => new Response("<html></html>", { status: 201 }),
  ],
  [
    "the network fails",
    async () => {
      throw new TypeError("Failed to fetch");
    },
  ],
])("is unavailable when %s", async (_reason, respond) => {
  stubFetch(respond);

  expect(await createRoom("senha")).toEqual({ status: "unavailable" });
});

it("gives up after 10 seconds", async () => {
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(AbortSignal.abort());
  stubFetch(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        if (init?.signal?.aborted) reject(init.signal.reason);
      }),
  );

  expect(await createRoom("senha")).toEqual({ status: "unavailable" });
  expect(timeout).toHaveBeenCalledWith(10_000);
});
