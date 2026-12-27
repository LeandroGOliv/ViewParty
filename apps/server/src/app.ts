import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { timingSafeEqual } from "hono/utils/buffer";
import { validator } from "hono/validator";
import { createAttemptLimit } from "./attempt-limit.ts";
import { createRoomCode } from "./room-code.ts";

const MAX_BODY_BYTES = 10_000;
const MAX_WRONG_PASSWORDS = 10;
const BLOCK_MS = 15 * 60_000;

type Dependencies = {
  groupPassword: string;
  rooms: { createRoom(code: string): Promise<void> };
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
          console.error("Could not create a room:", describe(error));
          return c.json({ error: "unavailable" as const }, 503);
        }
        return c.json({ code }, 201);
      },
    );
}

export type AppType = ReturnType<typeof createApp>;

// Only the message: an error object may carry the request with its secrets.
function describe(error: unknown): string {
  return error instanceof Error ? error.message : "unknown error";
}
