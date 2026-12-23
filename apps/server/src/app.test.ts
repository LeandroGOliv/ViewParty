import { expect, it } from "vitest";
import { app } from "./app.ts";

it("reports that the server is healthy", async () => {
  const response = await app.request("/api/health");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
