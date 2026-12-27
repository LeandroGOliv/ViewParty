import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { timingSafeEqual } from "hono/utils/buffer";
import { validator } from "hono/validator";
import { createAttemptLimit } from "./attempt-limit.ts";
import { createIdentity } from "./identity.ts";
import { readNickname } from "./nickname.ts";
import { createRoomCode } from "./room-code.ts";

const MAX_BODY_BYTES = 10_000;
const MAX_WRONG_PASSWORDS = 10;
const BLOCK_MS = 15 * 60_000;
// The secret that a browser tab creates for itself, with at least 128 random bits.
const SEAT = /^[\w-]{22,64}$/;

export type Rooms = {
  createRoom(code: string): Promise<void>;
  getRoom(
    code: string,
  ): Promise<{ identities: string[]; maxParticipants: number } | null>;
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
  const attempts = createAttemptLimit({
    max: MAX_WRONG_PASSWORDS,
    periodMs: BLOCK_MS,
    now,
  });

  return new Hono()
    .use("/api/*", bodyLimit({ maxSize: MAX_BODY_BYTES }))
    .get("/api/health", (c) => c.json({ status: "ok" as const }))
    .post(
      "/api/rooms",
      validator("json", (body: { password?: unknown } | null, c) => {
        const password = body?.password;
        return typeof password === "string"
          ? { password }
          : c.json({ error: "invalid_request" as const }, 400);
      }),
      async (c) => {
        const origin = getOrigin(c);
        const waitMs = attempts.attempt(origin);
        if (waitMs > 0) {
          const retryAfterSeconds = Math.ceil(waitMs / 1000);
          return c.json(
            { error: "too_many_attempts" as const, retryAfterSeconds },
            429,
          );
        }

        const { password } = c.req.valid("json");
        if (!(await timingSafeEqual(password, groupPassword))) {
          return c.json({ error: "wrong_password" as const }, 401);
        }
        attempts.reset(origin);

        const code = createRoomCode();
        try {
          await rooms.createRoom(code);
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
          { participants, full: participants >= room.maxParticipants },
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
        (body: { nickname?: unknown; seat?: unknown } | null, c) => {
          const nickname = readNickname(body?.nickname);
          if (nickname === null) {
            return c.json({ error: "invalid_nickname" as const }, 400);
          }
          const seat = body?.seat;
          if (typeof seat !== "string" || !SEAT.test(seat)) {
            return c.json({ error: "invalid_request" as const }, 400);
          }
          return { nickname, seat };
        },
      ),
      async (c) => {
        const code = c.req.param("code");
        const { nickname, seat } = c.req.valid("json");
        try {
          const room = await rooms.getRoom(code);
          if (!room) return c.json({ error: "room_not_found" as const }, 404);

          const identity = await createIdentity(code, seat);
          const isBack = room.identities.includes(identity);
          // Only to explain it early: LiveKit is what enforces the limit.
          if (!isBack && room.identities.length >= room.maxParticipants) {
            return c.json({ error: "room_full" as const }, 409);
          }

          return c.json(
            await rooms.createAccess(code, { identity, nickname }),
            200,
          );
        } catch (error) {
          return unavailable(c, error);
        }
      },
    );
}

export type AppType = ReturnType<typeof createApp>;

function unavailable(c: Context, error: unknown) {
  // Only the message: an error object may carry the request with its secrets.
  const message = error instanceof Error ? error.message : "unknown error";
  console.error("LiveKit failed:", message);
  return c.json({ error: "unavailable" as const }, 503);
}
