import { afterEach, expect, it, vi } from "vitest";
import { forget, recall, remember } from "./storage.ts";

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

it("remembers and forgets a value", () => {
  expect(recall("groupPassword")).toBeNull();

  remember("groupPassword", "senha");
  expect(recall("groupPassword")).toBe("senha");

  forget("groupPassword");
  expect(recall("groupPassword")).toBeNull();
});

it("works without memory when the browser blocks the storage", () => {
  for (const method of ["getItem", "setItem", "removeItem"] as const) {
    vi.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("denied", "SecurityError");
    });
  }

  remember("groupPassword", "senha");
  forget("groupPassword");
  expect(recall("groupPassword")).toBeNull();
});
