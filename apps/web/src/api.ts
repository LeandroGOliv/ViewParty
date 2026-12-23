import type { AppType } from "@viewparty/server";
import { hc } from "hono/client";

const HEALTH_TIMEOUT_MS = 5000;

export const api = hc<AppType>("/");

export async function isServerAvailable(): Promise<boolean> {
  try {
    const response = await api.api.health.$get(undefined, {
      init: { signal: AbortSignal.timeout(HEALTH_TIMEOUT_MS) },
    });
    if (!response.ok) return false;

    const { status } = await response.json();
    return status === "ok";
  } catch {
    return false;
  }
}
