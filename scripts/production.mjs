// Runs the production setup on this computer: `up`, `down`, or `test` with the setup up.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { findAddress } from "./address.mjs";
import { prepareCertificate } from "./certificate.mjs";

const SITE = "viewparty.localhost";
const LIVEKIT = `livekit.${SITE}`;
const TURN = `turn.${SITE}`;

const root = fileURLToPath(new URL("..", import.meta.url));
const folder = join(root, ".production");
const [action = "up", ...options] = process.argv.slice(2);

const env = { ...process.env, ...(await prepareSettings()) };
const compose =
  "docker compose -p viewparty-production -f compose.app.yaml -f compose.livekit.yaml -f infra/production.local.yaml";

switch (action) {
  case "up":
    await prepareCertificate(folder, [SITE, LIVEKIT, TURN]);
    run(`${compose} up --build --detach --wait`);
    console.log(`
Open https://${SITE} and accept the certificate, which only this computer knows.
The group password is in .production/settings. Stop with "pnpm production:stop".`);
    break;
  case "down":
    run(`${compose} down`);
    break;
  case "logs":
    run(`${compose} logs --no-color`);
    break;
  case "test":
    run(["pnpm test:e2e", ...options].join(" "), {
      E2E_PRODUCTION: `https://${SITE}`,
      LIVEKIT_API_URL: "ws://127.0.0.1:7880",
    });
    break;
  default:
    throw new Error(`Unknown action: ${action}`);
}

function run(command, extra = {}) {
  const { status } = spawnSync(command, {
    cwd: root,
    env: { ...env, ...extra },
    shell: true,
    stdio: "inherit",
  });
  if (status !== 0) process.exit(status ?? 1);
}

/** Secrets of this computer only, made once. */
async function prepareSettings() {
  const file = join(folder, "settings");
  if (!existsSync(file)) {
    const secret = () => randomBytes(24).toString("hex");
    mkdirSync(folder, { recursive: true });
    writeFileSync(
      file,
      `GROUP_PASSWORD=${secret()}\nLIVEKIT_API_KEY=${secret()}\nLIVEKIT_API_SECRET=${secret()}\n`,
      { mode: 0o600 },
    );
  }
  const address = await findAddress();
  return {
    ...parseEnv(readFileSync(file, "utf8")),
    LIVEKIT_URL: `wss://${LIVEKIT}`,
    LIVEKIT_API_URL: "http://livekit:7880",
    TURN_DOMAIN: TURN,
    NODE_IP: address,
    TURN_PRIVATE_PEERS: `[${address}/32]`,
  };
}
