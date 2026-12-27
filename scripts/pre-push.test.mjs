import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const { scripts } = JSON.parse(
  readFileSync(join(root, "package.json"), "utf8"),
);

// Git exports GIT_DIR and others to hooks. Without this, running these tests from
// the hook would act on the ViewParty repository instead of the temporary ones.
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
);

const folders = [];
after(() => {
  for (const folder of folders) {
    rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
  }
});

function createFolder() {
  const folder = mkdtempSync(join(tmpdir(), "viewparty-hook-"));
  folders.push(folder);
  return folder;
}

function run(command, cwd) {
  return spawnSync(command, { cwd, env, shell: true, encoding: "utf8" });
}

function mustRun(command, cwd) {
  const result = run(command, cwd);
  assert.equal(result.status, 0, `${command}\n${result.stderr}`);
  return result.stdout.trim();
}

function createRepository(check) {
  const remote = createFolder();
  mustRun("git init --bare", remote);

  const repository = createFolder();
  mustRun("git init -b topic", repository);
  mustRun("git config user.name Test", repository);
  mustRun("git config user.email test@example.com", repository);
  mustRun("git config commit.gpgsign false", repository);
  mustRun(`git remote add origin "${remote}"`, repository);
  cpSync(join(root, ".githooks"), join(repository, ".githooks"), {
    recursive: true,
  });
  writeFileSync(
    join(repository, "package.json"),
    JSON.stringify({ private: true, scripts: { check } }),
  );
  mustRun(scripts.prepare, repository);
  mustRun("git add . && git commit -m test", repository);
  return { remote, repository };
}

test("refuses the push when the check fails", () => {
  const { remote, repository } = createRepository("exit 1");

  assert.notEqual(run("git push origin topic", repository).status, 0);
  assert.equal(mustRun("git branch --list", remote), "");
});

test("lets the push through when the check passes", () => {
  const { remote, repository } = createRepository("exit 0");

  mustRun("git push origin topic", repository);
  assert.match(mustRun("git branch --list", remote), /topic/);
});

test("prepare does not fail outside a Git repository", () => {
  mustRun(scripts.prepare, createFolder());
});

test("the hook is committed as executable", () => {
  assert.match(mustRun("git ls-files -s .githooks/pre-push", root), /^100755 /);
});
