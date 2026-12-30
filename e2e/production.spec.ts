import { spawnSync } from "node:child_process";
import { type APIRequestContext, expect } from "@playwright/test";
import {
  cameraOf,
  createRoom,
  enter,
  expectToPlay,
  join,
  newPerson,
  people,
  screenOf,
  share,
  test,
} from "./app.ts";

const PROJECT = "viewparty-production";
const PASSWORD = process.env.GROUP_PASSWORD ?? "";

/** What it says, errors included: services write their logs in both places. */
function docker(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync("docker", args, {
    encoding: "utf8",
    maxBuffer: 100_000_000,
  });
  if (status !== 0) throw new Error(`docker ${args[0]} failed: ${stderr}`);
  return stdout + stderr;
}

const containerOf = (service: string) =>
  docker(
    "ps",
    "--quiet",
    `--filter=label=com.docker.compose.project=${PROJECT}`,
    `--filter=label=com.docker.compose.service=${service}`,
  ).trim();

const askForRoom = (
  request: APIRequestContext,
  password: string,
  forged: string,
) =>
  request.post("/api/rooms", {
    data: { password },
    headers: { "X-Forwarded-For": forged, "X-Real-Ip": forged },
  });

const ADDRESSES = {
  app: "/",
  livekit: (process.env.LIVEKIT_URL ?? "").replace(/^ws/, "http"),
};

/**
 * After a restart, the proxy goes on with the old route for a moment, then takes it away until the
 * service is healthy. It reads the containers at most every 2 seconds, so one good answer is not
 * enough.
 */
async function expectToAnswer(
  request: APIRequestContext,
  ...services: (keyof typeof ADDRESSES)[]
) {
  for (const service of services) {
    const health = () =>
      docker(
        "inspect",
        "--format={{.State.Health.Status}}",
        containerOf(service),
      ).trim();
    await expect.poll(health, { timeout: 60_000 }).toBe("healthy");
  }
  await expect(async () => {
    for (let second = 0; second < 5; second++) {
      for (const service of services) {
        expect((await request.get(ADDRESSES[service])).status()).toBe(200);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }).toPass({ timeout: 60_000 });
}

// These tests run in order: they block who tests, stop the services and read all the logs.
const codes: string[] = [];

test("@production video arrives through TURN alone, over TLS on the port of the site", async ({
  browser,
}) => {
  const code = await createRoom();
  codes.push(code);
  const ana = await join(browser, code, "Ana");
  await share(ana);

  const bia = await newPerson(browser);
  await bia.addInitScript(() => {
    const connections: RTCPeerConnection[] = [];
    Object.assign(window, { connections });
    const Original = window.RTCPeerConnection;
    const relayOnly = (configuration: RTCConfiguration = {}) => ({
      ...configuration,
      iceTransportPolicy: "relay" as const,
    });
    window.RTCPeerConnection = class extends Original {
      constructor(configuration?: RTCConfiguration) {
        super(relayOnly(configuration));
        connections.push(this);
      }
      override setConfiguration(configuration?: RTCConfiguration) {
        super.setConfiguration(relayOnly(configuration));
      }
    };
  });
  await enter(bia, code, "Bia");
  await expectToPlay(screenOf(bia, "Ana"));

  const ways = await bia.evaluate(async () => {
    const connections: RTCPeerConnection[] = Reflect.get(window, "connections");
    const found: (string | undefined)[] = [];
    for (const connection of connections) {
      const stats = await connection.getStats();
      for (const report of stats.values()) {
        if (report.type !== "transport" || !report.selectedCandidatePairId) {
          continue;
        }
        const pair = stats.get(report.selectedCandidatePairId);
        const local = stats.get(pair?.localCandidateId);
        // Only what goes through TURN has it. The type of the candidate does not tell: the
        // network of Docker changes the address on the way, and it stops being "relay".
        found.push(local?.relayProtocol);
      }
    }
    return found;
  });
  expect(ways.length).toBeGreaterThan(0);
  expect(new Set(ways)).toEqual(new Set(["tls"]));
});

test("@production the page needs nothing that its security policy blocks, and a foreign script does not run", async ({
  browser,
}) => {
  const code = await createRoom();
  codes.push(code);
  const ana = await join(browser, code, "Ana");
  await share(ana);

  const bia = await newPerson(browser);
  await bia.addInitScript(() => {
    const blocked: string[] = [];
    Object.assign(window, { blocked });
    document.addEventListener("securitypolicyviolation", (event) => {
      blocked.push(`${event.effectiveDirective} ${event.blockedURI}`);
    });
  });
  const blocked = () =>
    bia.evaluate((): string[] => Reflect.get(window, "blocked"));
  await enter(bia, code, "Bia");
  await expectToPlay(screenOf(bia, "Ana"));
  await bia.getByRole("button", { name: "Ligar câmera" }).click();
  await expectToPlay(cameraOf(ana, "Bia"));
  expect(await blocked()).toEqual([]);

  await bia.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.foreign = true";
    document.body.append(script);
  });
  await expect.poll(blocked).toEqual(["script-src-elem inline"]);
  expect(await bia.evaluate(() => "foreign" in window)).toBe(false);
});

test("@production a video goes on while the app is replaced", async ({
  browser,
  request,
}) => {
  test.setTimeout(180_000);
  const code = await createRoom();
  codes.push(code);
  const ana = await join(browser, code, "Ana");
  await share(ana);
  const bia = await join(browser, code, "Bia");
  await expectToPlay(screenOf(bia, "Ana"));

  // Coolify too stops the old app before it starts the new one.
  const app = containerOf("app");
  docker("stop", app);
  try {
    await expectToPlay(screenOf(bia, "Ana"));
  } finally {
    docker("start", app);
  }

  await expectToAnswer(request, "app");
  await expectToPlay(screenOf(bia, "Ana"));
  const caio = await join(browser, code, "Caio");
  await expectToPlay(screenOf(caio, "Ana"));
});

test("@production nobody runs as root, except the proxy, which Coolify brings", () => {
  for (const service of ["app", "livekit"]) {
    const user = docker("exec", containerOf(service), "id", "-u").trim();
    expect(user, service).not.toBe("0");
  }
});

test("@production the image of the app has no package manager", () => {
  // The app does not need them, and their flaws would come along.
  const found = docker(
    "exec",
    containerOf("app"),
    "sh",
    "-c",
    "for name in npm npx corepack yarn yarnpkg pnpm; do command -v $name; done; true",
  );
  expect(found.trim()).toBe("");
});

test("@production a forged address does not escape the limit of wrong passwords", async ({
  request,
}) => {
  const answers: number[] = [];
  for (let attempt = 1; attempt <= 11; attempt++) {
    const response = await askForRoom(
      request,
      "errada",
      `198.51.100.${attempt}`,
    );
    answers.push(response.status());
  }

  expect(answers.at(-1)).toBe(429);
  expect(answers[0]).toBe(401);
});

test("@production the menu of the server shows who is in a room, and removes them", async ({
  browser,
}) => {
  test.skip(process.platform === "win32", "It is made for the server.");
  const code = await createRoom();
  codes.push(code);
  const zoe = await join(browser, code, "Zoé");
  await share(zoe);
  await expectToPlay(screenOf(zoe, "Zoé"));

  test.setTimeout(120_000);
  const menu = (...answers: string[]) =>
    spawnSync("bash", ["../scripts/rooms.sh"], {
      input: `${answers.join("\n")}\n`,
      encoding: "utf8",
    }).stdout;
  const find = () => menu("s").match(/(\d+)\) 1 pessoa, .*: Zoé/)?.[1] ?? "";
  // LiveKit takes some seconds to count who has just arrived.
  await expect.poll(find, { timeout: 30_000 }).not.toBe("");
  const room = find();
  expect(menu(room, "s")).toContain("1) Zoé (tela)");

  // Only watching ends what was on air, until the person may stream again.
  menu(room, "1", "3", "s", "s");
  await expect(screenOf(zoe, "Zoé")).toBeHidden();
  menu(room, "1", "4", "s", "s");
  await share(zoe);
  await expectToPlay(screenOf(zoe, "Zoé"));

  menu(room, "1", "1", "s", "s");
  await expect(people(zoe)).toHaveCount(0);
});

test("@production the services come back by themselves after a failure", async ({
  request,
}) => {
  test.setTimeout(180_000);
  for (const service of ["app", "livekit"]) {
    const container = containerOf(service);
    const restarts = () =>
      Number(docker("inspect", "--format={{.RestartCount}}", container));
    const before = restarts();
    docker("exec", container, "kill", "1");
    await expect.poll(restarts, { timeout: 30_000 }).toBeGreaterThan(before);
  }

  await expect
    .poll(
      async () => {
        // The test above blocked this address, but restarting forgets it.
        const response = await askForRoom(request, PASSWORD, "198.51.100.1");
        if (response.status() === 201) {
          codes.push((await response.json()).code);
        }
        return response.status();
      },
      { timeout: 60_000 },
    )
    .toBe(201);

  await expectToAnswer(request, "app", "livekit");
});

test("@production the logs keep no password, token or room code", async ({
  browser,
}) => {
  // The room of this test is enough when it runs alone.
  const code = await createRoom();
  codes.push(code);
  await join(browser, code, "Ana");

  const logs = ["app", "livekit", "proxy"]
    .map((service) => docker("logs", containerOf(service)))
    .join("\n");

  expect(logs).not.toBe("");
  for (const secret of [
    PASSWORD,
    process.env.LIVEKIT_API_SECRET ?? "",
    ...codes,
    // How every token starts.
    "eyJhbGci",
  ]) {
    expect(secret).not.toBe("");
    expect(logs.includes(secret), `found ${secret.slice(0, 4)}…`).toBe(false);
  }
});

test("@production the logs of LiveKit keep no address of who joins", async ({
  browser,
}) => {
  const code = await createRoom();
  await share(await join(browser, code, "Ana"));
  await expectToPlay(screenOf(await join(browser, code, "Bia"), "Ana"));

  // How it writes the ways that the video found, with the address of each person.
  expect(docker("logs", containerOf("livekit"))).not.toMatch(
    /\b(?:host|srflx|prflx|relay) \[?[\da-f.:]+\]?:\d+/i,
  );
});
