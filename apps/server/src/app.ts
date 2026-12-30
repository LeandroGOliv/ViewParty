import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { timingSafeEqual } from "hono/utils/buffer";
import { validator } from "hono/validator";
import { createAttemptLimit } from "./attempt-limit.ts";
import { createIdentity } from "./identity.ts";
import { readNickname } from "./nickname.ts";
import { createRoomCode } from "./room-code.ts";
import { hashPassword, isPassword } from "./room-password.ts";

const MAX_BODY_BYTES = 10_000;
const MAX_WRONG_PASSWORDS = 10;
const BLOCK_MS = 15 * 60_000;
const MAX_ROOM_PASSWORD_LENGTH = 100;
// The secret that a browser tab creates for itself, with at least 128 random bits.
const SEAT = /^[\w-]{22,64}$/;

export type Rooms = {
  createRoom(code: string, passwordHash: string | null): Promise<void>;
  getRoom(code: string): Promise<{
    identities: string[];
    maxParticipants: number;
    /** Null when the link is enough to join. */
    passwordHash: string | null;
    /** When it ends, even with people inside. */
    closesAt: number;
  } | null>;
  createAccess(
    code: string,
    person: { identity: string; nickname: string },
  ): Promise<{ url: string; token: string }>;
};

type Dependencies = {
  groupPassword: string;
  rooms: Rooms;
  /** Tells visitors apart, to limit wrong passwords. */
  getOrigin: (c: Context) => string;
  now?: () => number;
};

export function createApp({
  groupPassword,
  rooms,
  getOrigin,
  now = Date.now,
}: Dependencies) {
  const limit = { max: MAX_WRONG_PASSWORDS, periodMs: BLOCK_MS, now };
  const attempts = createAttemptLimit(limit);
  const roomAttempts = createAttemptLimit(limit);

  return new Hono()
    .use("/api/*", bodyLimit({ maxSize: MAX_BODY_BYTES }))
    .get("/api/health", (c) => c.json({ status: "ok" as const }))
    .post(
      "/api/rooms",
      validator(
        "json",
        (body: { password?: unknown; roomPassword?: unknown } | null, c) => {
          const password = body?.password;
          const roomPassword = readRoomPassword(body?.roomPassword);
          return typeof password === "string" && roomPassword !== null
            ? { password, roomPassword }
            : c.json({ error: "invalid_request" as const }, 400);
        },
      ),
      async (c) => {
        const origin = getOrigin(c);
        const waitMs = attempts.attempt(origin);
        if (waitMs > 0) return tooManyAttempts(c, waitMs);

        const { password, roomPassword } = c.req.valid("json");
        if (!(await timingSafeEqual(password, groupPassword))) {
          return c.json({ error: "wrong_password" as const }, 401);
        }
        attempts.reset(origin);

        const code = createRoomCode();
        try {
          await rooms.createRoom(
            code,
            roomPassword ? await hashPassword(roomPassword) : null,
          );
        } catch (error) {
          return unavailable(c, error);
        }
        return c.json({ code }, 201);
      },
    )
    .get("/api/rooms/:code", async (c) => {
      try {
        const room = await rooms.getRoom(c.req.param("code"));
        if (!room) return c.json({ error: "room_not_found" as const }, 404);

        const participants = room.identities.length;
        return c.json(
          {
            participants,
            full: participants >= room.maxParticipants,
            locked: room.passwordHash !== null,
          },
          200,
        );
      } catch (error) {
        return unavailable(c, error);
      }
    })
    .post(
      "/api/rooms/:code/participants",
      validator(
        "json",
        (
          body: {
            nickname?: unknown;
            seat?: unknown;
            password?: unknown;
          } | null,
          c,
        ) => {
          const nickname = readNickname(body?.nickname);
          if (nickname === null) {
            return c.json({ error: "invalid_nickname" as const }, 400);
          }
          const seat = body?.seat;
          const password = readRoomPassword(body?.password);
          if (
            typeof seat !== "string" ||
            !SEAT.test(seat) ||
            password === null
          ) {
            return c.json({ error: "invalid_request" as const }, 400);
          }
          return { nickname, seat, password };
        },
      ),
      async (c) => {
        const code = c.req.param("code");
        const { nickname, seat, password } = c.req.valid("json");
        try {
          const room = await rooms.getRoom(code);
          if (!room) return c.json({ error: "room_not_found" as const }, 404);

          const identity = await createIdentity(code, seat);
          const isBack = room.identities.includes(identity);
          // Only to explain it early: LiveKit is what enforces the limit.
          if (!isBack && room.identities.length >= room.maxParticipants) {
            return c.json({ error: "room_full" as const }, 409);
          }

          if (room.passwordHash !== null) {
            if (!password) {
              return c.json({ error: "password_required" as const }, 401);
            }
            // By room too: entering one must not forget the mistakes made in another.
            const visitor = `${getOrigin(c)} ${code}`;
            const waitMs = roomAttempts.attempt(visitor);
            if (waitMs > 0) return tooManyAttempts(c, waitMs);
            if (!(await isPassword(password, room.passwordHash))) {
              return c.json({ error: "wrong_password" as const }, 401);
            }
            roomAttempts.reset(visitor);
          }

          const access = await rooms.createAccess(code, { identity, nickname });
          // Not the time itself: the clock of the visitor may be wrong.
          const closesInSeconds = Math.max(
            0,
            Math.round((room.closesAt - now()) / 1000),
          );
          return c.json({ ...access, closesInSeconds }, 200);
        } catch (error) {
          return unavailable(c, error);
        }
      },
    );
}

export type AppType = ReturnType<typeof createApp>;

/** Empty when there is none, and null when it cannot be one. */
function readRoomPassword(value: unknown = ""): string | null {
  if (typeof value !== "string") return null;
  const password = value.trim();
  return password.length <= MAX_ROOM_PASSWORD_LENGTH ? password : null;
}

function tooManyAttempts(c: Context, waitMs: number) {
  const retryAfterSeconds = Math.ceil(waitMs / 1000);
  return c.json(
    { error: "too_many_attempts" as const, retryAfterSeconds },
    429,
  );
}

function unavailable(c: Context, error: unknown) {
  // Only the message: an error object may carry the request with its secrets.
  const message = error instanceof Error ? error.message : "unknown error";
  console.error("LiveKit failed:", message);
  return c.json({ error: "unavailable" as const }, 503);
}
