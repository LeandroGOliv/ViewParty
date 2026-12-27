import type { InferResponseType } from "hono/client";
import { afterEach, expect, expectTypeOf, it, vi } from "vitest";
import { type api, isServerAvailable } from "./api.ts";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function stubFetch(respond: typeof fetch) {
  const stub = vi.fn(respond);
  vi.stubGlobal("fetch", stub);
  return stub;
}

it("matches the health contract of the server", () => {
  expectTypeOf<InferResponseType<typeof api.api.health.$get>>().toEqualTypeOf<{
    status: "ok";
  }>();
});

it("is available when the server is healthy", async () => {
  const fetchStub = stubFetch(async () => Response.json({ status: "ok" }));

  expect(await isServerAvailable()).toBe(true);
  expect(fetchStub.mock.calls[0]?.[0]).toBe("/api/health");
});

it("is unavailable when the proxy answers 500", async () => {
  stubFetch(async () => new Response("", { status: 500 }));

  expect(await isServerAvailable()).toBe(false);
});

it("is unavailable when the network fails", async () => {
  stubFetch(async () => {
    throw new TypeError("Failed to fetch");
  });

  expect(await isServerAvailable()).toBe(false);
});

it("is unavailable when the answer is not JSON", async () => {
  stubFetch(async () => new Response("<html></html>"));

  expect(await isServerAvailable()).toBe(false);
});

it("gives up after 5 seconds", async () => {
  const timeout = vi
    .spyOn(AbortSignal, "timeout")
    .mockReturnValue(AbortSignal.abort());
  stubFetch(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        if (init?.signal?.aborted) reject(init.signal.reason);
      }),
  );

  expect(await isServerAvailable()).toBe(false);
  expect(timeout).toHaveBeenCalledWith(5000);
});
