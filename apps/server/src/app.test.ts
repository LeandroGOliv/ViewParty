import { afterEach, expect, it, vi } from "vitest";
import { createApp, type Rooms } from "./app.ts";
import { hashPassword } from "./room-password.ts";

const PASSWORD = "senha-do-grupo";
const SEAT = "a".repeat(22);
const OTHER_SEAT = "b".repeat(22);

afterEach(() => {
  vi.restoreAllMocks();
});

function setup() {
  let time = 0;
  const createRoom = vi.fn<Rooms["createRoom"]>(async () => {});
  const getRoom = vi.fn<Rooms["getRoom"]>(async () => ({
    identities: ["ana", "bia"],
    maxParticipants: 6,
    passwordHash: null,
    closesAt: 60_000,
  }));
  const createAccess = vi.fn<Rooms["createAccess"]>(async () => ({
    url: "ws://livekit",
    token: "token",
  }));
  const app = createApp({
    groupPassword: PASSWORD,
    rooms: { createRoom, getRoom, createAccess },
    getOrigin: (c) => c.req.header("test-origin") ?? "someone",
    now: () => time,
  });

  return {
    app,
    createRoom,
    getRoom,
    createAccess,
    join: (
      nickname: unknown,
      seat: unknown = SEAT,
      code = "abc",
      password?: unknown,
      origin = "someone",
    ) =>
      app.request(`/api/rooms/${code}/participants`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "test-origin": origin },
        body: JSON.stringify({ nickname, seat, password }),
      }),
    wait: (minutes: number) => {
      time += minutes * 60_000;
    },
    create: (password: unknown, origin = "someone", roomPassword?: unknown) =>
      app.request("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json", "test-origin": origin },
        body: JSON.stringify({ password, roomPassword }),
      }),
  };
}

it("reports that the server is healthy", async () => {
  const response = await setup().app.request("/api/health");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

it("creates a room for the right password and returns its code", async () => {
  const { create, createRoom } = setup();

  const response = await create(PASSWORD);

  expect(response.status).toBe(201);
  const { code } = (await response.json()) as { code: string };
  // 128 random bits.
  expect(code).toMatch(/^[\w-]{22}$/);
  expect(createRoom).toHaveBeenCalledExactlyOnceWith(code, null);
});

it("never repeats a code", async () => {
  const { create, createRoom } = setup();

  for (let round = 0; round < 50; round++) await create(PASSWORD);

  const codes = createRoom.mock.calls.map(([code]) => code);
  expect(new Set(codes).size).toBe(50);
});

it.each(["errada", "", `${PASSWORD} `, PASSWORD.toUpperCase()])(
  "refuses the password %j and creates nothing",
  async (password) => {
    const { create, createRoom } = setup();

    const response = await create(password);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "wrong_password" });
    expect(createRoom).not.toHaveBeenCalled();
  },
);

it.each([[undefined], [null], [1], [["a"]], [{ a: 1 }]])(
  "refuses %j, which is not a password",
  async (password) => {
    const response = await setup().create(password);

    expect(response.status).toBe(400);
  },
);

it("refuses a body that is too large", async () => {
  expect((await setup().create("x".repeat(20_000))).status).toBe(413);
});

it("blocks an origin for 15 minutes after 10 wrong passwords", async () => {
  const { create, createRoom, wait } = setup();
  for (let attempt = 0; attempt < 10; attempt++) {
    expect((await create("errada")).status).toBe(401);
  }

  // Even the right password, or guessing could go on during the block.
  const blocked = await create(PASSWORD);
  expect(blocked.status).toBe(429);
  expect(await blocked.json()).toEqual({
    error: "too_many_attempts",
    retryAfterSeconds: 900,
  });
  expect(createRoom).not.toHaveBeenCalled();

  expect((await create(PASSWORD, "someone else")).status).toBe(201);

  wait(14);
  expect((await create(PASSWORD)).status).toBe(429);
  wait(1);
  expect((await create(PASSWORD)).status).toBe(201);
});

it("does not let simultaneous attempts escape the limit", async () => {
  const { create } = setup();

  const responses = await Promise.all(
    Array.from({ length: 30 }, () => create("errada")),
  );

  expect(responses.filter(({ status }) => status === 401)).toHaveLength(10);
  expect(responses.filter(({ status }) => status === 429)).toHaveLength(20);
});

it("forgets the wrong passwords after a right one", async () => {
  const { create } = setup();

  for (let round = 0; round < 3; round++) {
    for (let attempt = 0; attempt < 9; attempt++) await create("errada");
    expect((await create(PASSWORD)).status).toBe(201);
  }
});

it("says that it is unavailable when LiveKit fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { create, createRoom } = setup();
  createRoom.mockRejectedValue(new Error("connection refused"));

  const response = await create(PASSWORD);

  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ error: "unavailable" });
});

it("never writes the password to logs or answers", async () => {
  const output = (["log", "info", "warn", "error", "debug"] as const).map(
    (level) => vi.spyOn(console, level).mockImplementation(() => {}),
  );
  const { app, create, createRoom } = setup();
  const typed = "senha-digitada";

  const answers = [
    await create(typed),
    await create([typed]),
    await create(PASSWORD),
    await app.request("/api/rooms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: `{"password":"${typed}`,
    }),
  ];
  createRoom.mockRejectedValue(new Error("connection refused"));
  answers.push(await create(PASSWORD));

  const written = [
    ...output.flatMap((spy) => spy.mock.calls.flat().map(String)),
    ...(await Promise.all(answers.map((answer) => answer.text()))),
  ].join("\n");
  expect(written).toContain("connection refused");
  expect(written).not.toContain(typed);
  expect(written).not.toContain(PASSWORD);
});

it("tells how full a room is", async () => {
  const { app, getRoom } = setup();

  const response = await app.request("/api/rooms/abc");

  expect(getRoom).toHaveBeenCalledWith("abc");
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    participants: 2,
    full: false,
    locked: false,
  });

  getRoom.mockResolvedValue({
    identities: ["ana"],
    maxParticipants: 1,
    passwordHash: null,
    closesAt: 60_000,
  });
  const full = await app.request("/api/rooms/abc");
  expect(await full.json()).toEqual({
    participants: 1,
    full: true,
    locked: false,
  });
});

it("gives access to one room", async () => {
  const { createAccess, join } = setup();

  const response = await join("  Ana   Lu ");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    url: "ws://livekit",
    token: "token",
    closesInSeconds: 60,
  });
  expect(createAccess).toHaveBeenCalledExactlyOnceWith("abc", {
    identity: expect.any(String),
    nickname: "Ana Lu",
  });
});

it("gives the same identity only to the same seat of the same room", async () => {
  const { createAccess, join } = setup();

  await join("Ana");
  await join("Ana");
  await join("Ana", OTHER_SEAT);
  await join("Ana", SEAT, "other-room");

  const [first, again, otherSeat, otherRoom] = createAccess.mock.calls.map(
    ([, { identity }]) => identity,
  );
  expect(again).toBe(first);
  expect(new Set([first, otherSeat, otherRoom]).size).toBe(3);
  // Everyone in the room sees the identity, and could take the seat with its secret.
  expect(first).not.toContain(SEAT);
});

it("lets who is already in a full room come back", async () => {
  const { createAccess, getRoom, join } = setup();
  await join("Ana");
  const identity = createAccess.mock.calls[0]?.[1].identity ?? "";
  getRoom.mockResolvedValue({
    identities: [identity],
    maxParticipants: 1,
    passwordHash: null,
    closesAt: 60_000,
  });

  expect((await join("Ana")).status).toBe(200);
  expect((await join("Bia", OTHER_SEAT)).status).toBe(409);
});

it.each([[null], [1], [""], ["short"], ["x".repeat(200)]])(
  "refuses the seat %j",
  async (seat) => {
    const response = await setup().join("Ana", seat);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_request" });
  },
);

it.each([[undefined], [1], [""], ["   "], ["\u200b"], ["x".repeat(25)]])(
  "refuses the nickname %j",
  async (nickname) => {
    const { createAccess, join } = setup();

    const response = await join(nickname);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "invalid_nickname" });
    expect(createAccess).not.toHaveBeenCalled();
  },
);

it("gives no access to a full room", async () => {
  const { createAccess, getRoom, join } = setup();
  getRoom.mockResolvedValue({
    identities: ["ana"],
    maxParticipants: 1,
    passwordHash: null,
    closesAt: 60_000,
  });

  const response = await join("Bia");

  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({ error: "room_full" });
  expect(createAccess).not.toHaveBeenCalled();
});

it("says that a room does not exist", async () => {
  const { app, getRoom, join } = setup();
  getRoom.mockResolvedValue(null);

  for (const response of [
    await join("Bia"),
    await app.request("/api/rooms/abc"),
  ]) {
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "room_not_found" });
  }
});

it("cannot check a room while LiveKit is down", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const { app, getRoom, join } = setup();
  getRoom.mockRejectedValue(new Error("connection refused"));

  for (const response of [
    await join("Bia"),
    await app.request("/api/rooms/abc"),
  ]) {
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "unavailable" });
  }
});

/** A room whose password is "sofá". */
async function setupLocked() {
  const test = setup();
  await test.create(PASSWORD, "someone", "sofá");
  const passwordHash = test.createRoom.mock.calls[0]?.[1] ?? null;
  test.getRoom.mockResolvedValue({
    identities: [],
    maxParticipants: 6,
    passwordHash,
    closesAt: 60_000,
  });
  return { ...test, passwordHash };
}

it("creates a room with a password, and keeps only a hash of it", async () => {
  const { app, passwordHash } = await setupLocked();

  expect(passwordHash).toEqual(expect.any(String));
  expect(passwordHash).not.toContain("sofá");
  const response = await app.request("/api/rooms/abc");
  expect(await response.json()).toMatchObject({ locked: true });
  expect(JSON.stringify(await (await app.request("/api/rooms/abc")).json()))
    // Outside the room, nobody could test guesses against it.
    .not.toContain(passwordHash);
});

it.each([undefined, "", "   "])(
  "creates a room without a password for %j",
  async (roomPassword) => {
    const { create, createRoom } = setup();

    expect((await create(PASSWORD, "someone", roomPassword)).status).toBe(201);
    expect(createRoom.mock.calls[0]?.[1]).toBeNull();
  },
);

it.each([[1], [["a"]], ["x".repeat(101)]])(
  "refuses %j as the password of a room",
  async (roomPassword) => {
    const { create, createRoom } = setup();

    expect((await create(PASSWORD, "someone", roomPassword)).status).toBe(400);
    expect(createRoom).not.toHaveBeenCalled();
  },
);

it("gives access to a locked room only for its password", async () => {
  const { createAccess, join } = await setupLocked();

  const without = await join("Bia");
  expect(without.status).toBe(401);
  expect(await without.json()).toEqual({ error: "password_required" });

  const wrong = await join("Bia", SEAT, "abc", "errada");
  expect(wrong.status).toBe(401);
  expect(await wrong.json()).toEqual({ error: "wrong_password" });
  expect(createAccess).not.toHaveBeenCalled();

  // Spaces around it are easy to copy by accident.
  expect((await join("Bia", SEAT, "abc", " sofá ")).status).toBe(200);
});

it("blocks who guesses the password of a room, without blocking the creation of rooms", async () => {
  const { create, join, wait } = await setupLocked();
  for (let attempt = 0; attempt < 10; attempt++) {
    expect((await join("Bia", SEAT, "abc", "errada")).status).toBe(401);
  }

  const blocked = await join("Bia", SEAT, "abc", "sofá");
  expect(blocked.status).toBe(429);
  expect(await blocked.json()).toEqual({
    error: "too_many_attempts",
    retryAfterSeconds: 900,
  });
  expect((await join("Caio", OTHER_SEAT, "abc", "sofá", "else")).status).toBe(
    200,
  );
  expect((await create(PASSWORD)).status).toBe(201);

  wait(15);
  expect((await join("Bia", SEAT, "abc", "sofá")).status).toBe(200);
});

it("does not forget the wrong passwords of a room after entering another", async () => {
  const { join, getRoom } = setup();
  const passwordHash = await hashPassword("pipoca");
  const otherHash = await hashPassword("outra");
  getRoom.mockImplementation(async (code) => ({
    identities: [],
    maxParticipants: 6,
    passwordHash: code === "abc" ? passwordHash : otherHash,
    closesAt: 60_000,
  }));

  for (let attempt = 0; attempt < 10; attempt++) {
    expect((await join("Ana", SEAT, "abc", "errada")).status).toBe(401);
    // Nor do they block other rooms.
    expect((await join("Ana", SEAT, "other", "outra")).status).toBe(200);
  }

  expect((await join("Ana", SEAT, "abc", "pipoca")).status).toBe(429);
});

it("does not count who has not typed the password yet", async () => {
  const { join } = await setupLocked();

  for (let round = 0; round < 20; round++) {
    expect((await join("Bia")).status).toBe(401);
  }
  expect((await join("Bia", SEAT, "abc", "sofá")).status).toBe(200);
});

it("tells how long the room still lasts", async () => {
  const { getRoom, join, wait } = setup();
  const room = { identities: [], maxParticipants: 6, passwordHash: null };
  getRoom.mockResolvedValue({ ...room, closesAt: 10 * 60_000 });
  wait(9);
  expect(await (await join("Ana")).json()).toMatchObject({
    closesInSeconds: 60,
  });

  // It is about to be closed.
  wait(2);
  expect(await (await join("Ana")).json()).toMatchObject({
    closesInSeconds: 0,
  });
});
