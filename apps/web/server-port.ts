import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { readPort } from "@viewparty/server/config";

/**
 * The port of the server in development. Reads the same places as its `--env-file`, by the
 * same rule. Vite would also read others, like `.env.local`, and look for it elsewhere.
 */
export function readServerPort(
  folder: string,
  env: Record<string, string | undefined>,
): number {
  const file = join(folder, ".env");
  const saved = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  return readPort({ ...saved, ...env });
}
