import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { isServerAvailable } from "./api.ts";

vi.mock("./api.ts", () => ({ isServerAvailable: vi.fn() }));

afterEach(cleanup);

it.each([
  ["checking", new Promise<boolean>(() => {}), "Verificando o servidor…"],
  ["available", Promise.resolve(true), "Servidor disponível"],
  ["unavailable", Promise.resolve(false), "Servidor indisponível"],
])("shows the product name and the %s state", async (_state, answer, text) => {
  vi.mocked(isServerAvailable).mockReturnValue(answer);

  render(<App />);

  expect(
    screen.getByRole("heading", { level: 1, name: "ViewParty" }),
  ).toBeDefined();
  await vi.waitFor(() =>
    expect(screen.getByRole("status").textContent).toBe(text),
  );
});
