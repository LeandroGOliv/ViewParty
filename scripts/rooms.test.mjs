import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  chmodSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("rooms.sh", import.meta.url));
const folder = mkdtempSync(join(tmpdir(), "viewparty-rooms-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const json = (value) => JSON.stringify(value, null, 2);
const ROOMS = json({
  // LiveKit does not give them in any order.
  rooms: [
    { sid: "RM_2", name: "older-room", creationTime: "900" },
    {
      sid: "RM_1",
      name: "hash-of-room",
      creationTime: "1000",
      numParticipants: 2,
    },
  ],
});
const PEOPLE = json({
  participants: [
    {
      sid: "PA_1",
      identity: "id-ana",
      name: 'Ana "x" \u001b[31m',
      tracks: [
        { sid: "TR_1", name: "a", source: "SCREEN_SHARE" },
        { sid: "TR_2", source: "SCREEN_SHARE_AUDIO" },
        { sid: "TR_3", source: "CAMERA", muted: true },
      ],
      permission: { canSubscribe: true },
    },
    { sid: "PA_2", identity: "id-bia", name: "Bia" },
  ],
});

/** Runs the menu with these answers. Docker is a script that writes down what it is asked. */
function run(
  answers,
  { args = "", running = true, rooms = ROOMS, refused = false } = {},
) {
  const log = join(folder, "log");
  writeFileSync(log, "");
  writeFileSync(join(folder, "rooms.json"), rooms);
  writeFileSync(join(folder, "people.json"), PEOPLE);
  writeFileSync(
    join(folder, "docker"),
    `#!/bin/sh
case "$1" in
  ps) ${running ? 'echo "abc livekit/livekit-server:v9"' : ":"} ;;
  exec) echo "key: secret" ;;
  run)
    while [ "$1" != "--yes" ]; do shift; done
    shift
    echo "$*" >> log
    ${refused ? 'echo "invalid API key" >&2; exit 1' : ""}
    case "$*" in
      "room list --json") cat rooms.json ;;
      "room participants list"*) cat people.json ;;
    esac ;;
esac
`,
  );
  chmodSync(join(folder, "docker"), 0o755);
  // Git brings its own shell on Windows, where "bash" may be another system.
  const alias = `!cd "$FAKE" && PATH="$PWD:$PATH" bash "$SCRIPT" ${args}`;
  let output;
  let failed = false;
  try {
    output = execFileSync("git", ["-c", `alias.menu=${alias}`, "menu"], {
      input: `${answers.join("\n")}\n`,
      encoding: "utf8",
      env: { ...process.env, FAKE: folder, SCRIPT: script },
    });
  } catch (error) {
    failed = true;
    output = error.stdout + error.stderr;
  }
  const asked = readFileSync(log, "utf8").trim().split("\n").filter(Boolean);
  const changes = asked.filter((line) => !line.includes("list"));
  return { output, asked, changes, failed };
}

test("shows the rooms, who is in them and what they show", () => {
  const { output, changes } = run(["1", "s"]);

  assert.match(output, /1\) 2 pessoas/);
  assert.match(output, /Ana "x".* \(tela\)/);
  assert.match(output, /2\) Bia/);
  assert.deepEqual(changes, []);
});

test("lists the newest room first, and asks only about those with people", () => {
  const { output, asked } = run(["s"]);

  assert.match(output, /1\) 2 pessoas.*\n +2\) vazia/);
  assert.deepEqual(asked, [
    "room list --json",
    "room participants list --json hash-of-room",
  ]);
});

test("a nickname cannot send commands to the terminal", () => {
  assert.ok(!run(["1", "s"]).output.includes("\u001b[31m"));
});

test("removes a person, only after a confirmation", () => {
  assert.deepEqual(run(["1", "2", "1", "n", "s"]).changes, []);
  assert.deepEqual(run(["1", "2", "1", "s", "s"]).changes, [
    "room participants remove --room hash-of-room --identity id-bia",
  ]);
});

test("cuts everything that a person has on air", () => {
  assert.deepEqual(run(["1", "1", "2", "s", "s"]).changes, [
    "room mute-track --room hash-of-room --identity id-ana --mute TR_1",
    "room mute-track --room hash-of-room --identity id-ana --mute TR_2",
  ]);
});

test("lets a person only watch, and stream again", () => {
  const update =
    "room participants update --room hash-of-room --identity id-bia --permissions";
  assert.deepEqual(run(["1", "2", "3", "s", "s"]).changes, [
    `${update} {"can_subscribe":true,"can_publish":false}`,
  ]);
  assert.deepEqual(run(["1", "2", "4", "s", "s"]).changes, [
    `${update} {"can_subscribe":true,"can_publish":true}`,
  ]);
});

test("closes a room, only after a confirmation", () => {
  assert.deepEqual(run(["1", "e", "", "s"]).changes, []);
  assert.deepEqual(run(["1", "e", "s", "s"]).changes, [
    "room delete hash-of-room",
  ]);
});

test("ignores an answer that is not in the list", () => {
  assert.deepEqual(run(["7", "abc", "0", "1", "9", "s"]).changes, []);
});

test("says that there are no rooms, and ends when the input does", () => {
  assert.match(run([], { rooms: "{}" }).output, /Nenhuma sala aberta/);
});

test("does not say that there are no rooms when it could not ask", () => {
  const { output, failed } = run(["s"], { refused: true });

  assert.ok(failed);
  assert.match(output, /invalid API key/);
  assert.doesNotMatch(output, /Nenhuma sala/);
});

test("explains when it does not find LiveKit", () => {
  const { output, failed } = run([], { running: false });

  assert.ok(failed);
  assert.match(output, /sudo/);
});

test("passes any other command on to LiveKit", () => {
  assert.deepEqual(run([], { args: "room delete another" }).changes, [
    "room delete another",
  ]);
});
