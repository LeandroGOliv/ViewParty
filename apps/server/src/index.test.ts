import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

it("does not start without the group password", () => {
  const { status, stderr } = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("./index.ts", import.meta.url))],
    {
      encoding: "utf8",
      timeout: 10_000,
      env: {
        ...process.env,
        GROUP_PASSWORD: "",
        LIVEKIT_URL: "ws://localhost:7880",
        LIVEKIT_API_KEY: "key",
        LIVEKIT_API_SECRET: "secret",
      },
    },
  );

  expect(status).toBe(1);
  expect(stderr).toContain("GROUP_PASSWORD is required");
}, 15_000);
