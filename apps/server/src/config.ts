const DEFAULT_PORT = 3000;
const DEFAULT_MAX_PARTICIPANTS = 6;
const DEFAULT_ROOM_EXPIRY_SECONDS = 30 * 60;

type Env = Record<string, string | undefined>;

export type LiveKitConfig = {
  /** Where browsers connect. */
  url: string;
  /** Where this server connects. */
  apiUrl: string;
  apiKey: string;
  apiSecret: string;
};

export type RoomLimits = { maxParticipants: number; expirySeconds: number };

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
  return {
    url,
    apiUrl: env.LIVEKIT_API_URL || url,
    apiKey: readRequired(env, "LIVEKIT_API_KEY"),
    apiSecret: readRequired(env, "LIVEKIT_API_SECRET"),
  };
}

export function readGroupPassword(env: Env): string {
  return readRequired(env, "GROUP_PASSWORD");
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

function readRequired(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}
