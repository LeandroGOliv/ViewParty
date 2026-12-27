import { useSyncExternalStore } from "react";

export const roomPath = (code: string) => `/s/${code}`;

/** The room code in the address, or null outside a room. */
export function useRoomCode(): string | null {
  return useSyncExternalStore(subscribe, readRoomCode);
}

export function navigate(path: string): void {
  history.pushState(null, "", path);
  // The browser announces only the back and forward buttons.
  dispatchEvent(new PopStateEvent("popstate"));
}

function subscribe(onChange: () => void) {
  addEventListener("popstate", onChange);
  return () => removeEventListener("popstate", onChange);
}

function readRoomCode(): string | null {
  return location.pathname.match(/^\/s\/([^/]+)\/?$/)?.[1] ?? null;
}
