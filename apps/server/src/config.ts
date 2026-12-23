const DEFAULT_PORT = 3000;

export function readPort(env: Record<string, string | undefined>): number {
  if (!env.PORT) return DEFAULT_PORT;

  const port = Number(env.PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(
      `PORT must be an integer between 1 and 65535, got "${env.PORT}"`,
    );
  }
  return port;
}
