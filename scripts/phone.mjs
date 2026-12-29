// Opens the development app to the phones of the local network, over HTTPS.
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { findAddress } from "./address.mjs";
import { prepareCertificate } from "./certificate.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const folder = fileURLToPath(new URL("../.phone", import.meta.url));

const address = process.env.PHONE_ADDRESS || (await findAddress());
await prepareCertificate(folder, [address]);

const env = {
  ...process.env,
  PHONE_FOLDER: folder,
  // The page is on HTTPS, so its WebSocket goes through the web app too.
  LIVEKIT_URL: `wss://${address}:5173/livekit`,
  LIVEKIT_API_URL: "ws://localhost:7880",
  LIVEKIT_NODE_IP: address,
  LIVEKIT_MEDIA_BIND: "0.0.0.0",
};
const livekit = spawnSync("docker compose up --detach --wait", {
  cwd: root,
  env,
  shell: true,
  stdio: "inherit",
});
if (livekit.status !== 0) process.exit(1);

console.log(`
On the phone, in the same network:
  1. Trust the certificate, only once: https://${address}:5173/authority.crt
     (docs/phone.md says how)
  2. Open https://${address}:5173

Stop with Ctrl+C, and run "pnpm livekit" to close LiveKit to the network again.
`);
spawn("pnpm dev", { cwd: root, env, shell: true, stdio: "inherit" }).on(
  "exit",
  (code) => process.exit(code ?? 0),
);
