import { afterEach, expect, it, vi } from "vitest";
import { checkRoom, createRoom, requestAccess } from "./api.ts";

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
  expect(init?.body).toBe('{"password":"senha","roomPassword":""}');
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

it("checks how full a room is", async () => {
  const stub = stubFetch(async () =>
    Response.json({ participants: 2, full: false, locked: true }),
  );

  expect(await checkRoom("abc")).toEqual({
    status: "open",
    participants: 2,
    full: false,
    locked: true,
  });
  expect(stub.mock.calls[0]?.[0]).toBe("/api/rooms/abc");
});

it("gets access to a room", async () => {
  const stub = stubFetch(async () =>
    Response.json({
      url: "ws://livekit",
      token: "token",
      closesInSeconds: 60,
    }),
  );

  expect(await requestAccess("abc", "Ana", "seat")).toEqual({
    status: "allowed",
    url: "ws://livekit",
    token: "token",
    closesInSeconds: 60,
  });
  expect(stub.mock.calls[0]?.[0]).toBe("/api/rooms/abc/participants");
  expect(stub.mock.calls[0]?.[1]?.body).toBe(
    '{"nickname":"Ana","seat":"seat","password":""}',
  );
});

it.each([
  [404, "gone"],
  [409, "full"],
  [400, "invalid_nickname"],
  [503, "unavailable"],
])("understands the refusal %i", async (status, meaning) => {
  stubFetch(async () => Response.json({ error: "x" }, { status }));

  expect(await requestAccess("abc", "Ana", "seat")).toEqual({
    status: meaning,
  });
});

it("understands that a room is gone or cannot be checked", async () => {
  stubFetch(async () => Response.json({ error: "x" }, { status: 404 }));
  expect(await checkRoom("abc")).toEqual({ status: "gone" });

  stubFetch(async () => new Response("", { status: 500 }));
  expect(await checkRoom("abc")).toEqual({ status: "unavailable" });
});

it("sends the password of the room, if there is one", async () => {
  const stub = stubFetch(async () =>
    Response.json({ code: "abc" }, { status: 201 }),
  );
  await createRoom("senha", "sofá");
  await requestAccess("abc", "Ana", "seat", "sofá");

  expect(
    stub.mock.calls.map(([, init]) => JSON.parse(String(init?.body))),
  ).toEqual([
    { password: "senha", roomPassword: "sofá" },
    { nickname: "Ana", seat: "seat", password: "sofá" },
  ]);
});

it.each([
  [401, "password_required"],
  [401, "wrong_password"],
  [429, "too_many_attempts"],
])("understands %i, %s, when entering", async (status, error) => {
  stubFetch(async () => Response.json({ error }, { status }));

  expect(await requestAccess("abc", "Ana", "seat")).toEqual({ status: error });
});
