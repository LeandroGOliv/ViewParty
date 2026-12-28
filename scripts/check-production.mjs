// Checks the server from the outside, as a visitor sees it:
//   pnpm production:check viewparty.example.com
// The address is not written anywhere, because the repository is public.
import { connect } from "node:net";
import { connect as connectTls } from "node:tls";
import { pathToFileURL } from "node:url";

const TIMEOUT_MS = 5000;

/** The TCP ports in docs/production.md. UDP does not answer, so only a real room tests it. */
const DOCUMENTED = [22, 80, 443, 7881];
/** What tends to be left open: databases, panels, Docker, Coolify and LiveKit itself. */
const SHOULD_BE_CLOSED = [
  21, 23, 25, 111, 2375, 2376, 3000, 3306, 3478, 5349, 5432, 6001, 6002, 6379,
  6789, 7880, 8000, 8080, 8443, 9000, 9090, 27017,
];

export function isOpen(host, port, timeout = TIMEOUT_MS) {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout });
    const end = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.on("connect", () => end(true));
    socket.on("timeout", () => end(false));
    socket.on("error", () => end(false));
  });
}

/** Whether a browser would accept the certificate, and for how many days. */
function certificateOf(host) {
  return new Promise((resolve, reject) => {
    const socket = connectTls(
      { host, port: 443, servername: host, timeout: TIMEOUT_MS },
      () => {
        const days =
          (new Date(socket.getPeerCertificate().valid_to) - Date.now()) /
          86_400_000;
        socket.destroy();
        resolve(`válido por mais ${Math.floor(days)} dias`);
      },
    );
    socket.on("timeout", () => socket.destroy(new Error("sem resposta")));
    socket.on("error", reject);
  });
}

async function expectStatus(url, expected, options) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (response.status !== expected) {
    throw new Error(`respondeu ${response.status}, e não ${expected}`);
  }
  return "ok";
}

async function expectPort(host, port, open) {
  if ((await isOpen(host, port)) !== open) {
    throw new Error(open ? "fechada" : "ABERTA");
  }
  return open ? "aberta" : "fechada";
}

export function listChecks(site) {
  const livekit = `livekit.${site}`;
  const turn = `turn.${site}`;
  return [
    ...[site, livekit, turn].map((host) => [
      `certificado de ${host}`,
      () => certificateOf(host),
    ]),
    ["página", () => expectStatus(`https://${site}/`, 200)],
    ["servidor", () => expectStatus(`https://${site}/api/health`, 200)],
    // It also shows that the app reaches LiveKit, with the right keys.
    [
      "app falando com o LiveKit",
      () => expectStatus(`https://${site}/api/rooms/nenhuma`, 404),
    ],
    ["LiveKit", () => expectStatus(`https://${livekit}/`, 200)],
    ...DOCUMENTED.map((port) => [
      `porta ${port}`,
      () => expectPort(site, port, true),
    ]),
    ...SHOULD_BE_CLOSED.map((port) => [
      `porta ${port}`,
      () => expectPort(site, port, false),
    ]),
  ];
}

async function main() {
  const site = process.argv[2];
  if (!site) throw new Error("Falta o endereço: pnpm production:check <site>");

  const results = await Promise.all(
    listChecks(site).map(async ([name, check]) => {
      try {
        return { name, ok: true, text: await check() };
      } catch (error) {
        const reason = error.cause?.message ?? error.message;
        return { name, ok: false, text: reason };
      }
    }),
  );
  for (const { name, ok, text } of results) {
    console.log(`${ok ? "✔" : "✘"} ${name}: ${text}`);
  }
  if (results.some(({ ok }) => !ok)) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
