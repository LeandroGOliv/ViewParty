const DEFAULT_PORT = 3000;
const DEFAULT_MAX_PARTICIPANTS = 6;
const DEFAULT_ROOM_EXPIRY_SECONDS = 30 * 60;
const DEFAULT_ROOM_MAX_SECONDS = 4 * 60 * 60;

// Public, because they are in .env.example and infra/livekit.dev.yaml.
const DEVELOPMENT_ONLY = [
  "development-only-password",
  "devkey",
  "development-only-secret-never-use-in-production",
];
// LiveKit asks for the same.
const MIN_SECRET_LENGTH = 32;

type Env = Record<string, string | undefined>;

export type LiveKitConfig = {
  /** Where browsers connect. */
  url: string;
  /** Where this server connects. */
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
};

export type RoomLimits = {
  maxParticipants: number;
  /** How long a room without people lasts. */
  expirySeconds: number;
  /** How long any room lasts. */
  maxSeconds: number;
};

export function readPort(env: Env): number {
  if (!env.PORT) return DEFAULT_PORT;

  const port = Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 1 and 65535, got "${env.PORT}"`,
    );
  }
  return port;
}

// There are no defaults on purpose: the development keys are public, and
// production must not fall back to them.
export function readLiveKitConfig(env: Env): LiveKitConfig {
  const url = readRequired(env, "LIVEKIT_URL");
  const apiSecret = readSecret(env, "LIVEKIT_API_SECRET");
  if (isProduction(env) && apiSecret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `LIVEKIT_API_SECRET must have at least ${MIN_SECRET_LENGTH} characters`,
    );
  }
  return {
    url,
    apiUrl: env.LIVEKIT_API_URL || url,
    apiKey: readSecret(env, "LIVEKIT_API_KEY"),
    apiSecret,
  };
}

export function readGroupPassword(env: Env): string {
  return readSecret(env, "GROUP_PASSWORD");
}

/** Whether visitors arrive through a proxy, which then tells their address. */
export function readBehindProxy(env: Env): boolean {
  const value = env.BEHIND_PROXY || "false";
  if (value !== "true" && value !== "false") {
    throw new Error(`BEHIND_PROXY must be true or false, got "${value}"`);
  }
  return value === "true";
}

export function readRoomLimits(env: Env): RoomLimits {
  return {
    maxParticipants: readPositive(
      env,
      "ROOM_MAX_PARTICIPANTS",
      DEFAULT_MAX_PARTICIPANTS,
    ),
    expirySeconds: readPositive(
      env,
      "ROOM_EXPIRY_SECONDS",
      DEFAULT_ROOM_EXPIRY_SECONDS,
    ),
    maxSeconds: readPositive(env, "ROOM_MAX_SECONDS", DEFAULT_ROOM_MAX_SECONDS),
  };
}

function readPositive(env: Env, name: string, fallback: number): number {
  if (!env[name]) return fallback;

  const value = Number(env[name]);
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a positive integer, got "${env[name]}"`);
  }
  return value;
}

function isProduction(env: Env): boolean {
  return env.NODE_ENV === "production";
}

function readSecret(env: Env, name: string): string {
  const value = readRequired(env, name);
  if (isProduction(env) && DEVELOPMENT_ONLY.includes(value)) {
    throw new Error(`${name} has the public value used in development`);
  }
  return value;
}

function readRequired(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}
