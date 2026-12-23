const DEFAULT_PORT = 3000;

type Env = Record<string, string | undefined>;

export type LiveKitConfig = { url: string; apiKey: string; apiSecret: string };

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
  return {
    url: readRequired(env, "LIVEKIT_URL"),
    apiKey: readRequired(env, "LIVEKIT_API_KEY"),
    apiSecret: readRequired(env, "LIVEKIT_API_SECRET"),
  };
}

function readRequired(env: Env, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}
