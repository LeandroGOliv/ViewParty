import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Notice } from "./Notice.tsx";

afterEach(cleanup);

it("announces information without interrupting", () => {
  render(<Notice>Reconectando…</Notice>);

  expect(screen.getByRole("status").textContent).toBe("Reconectando…");
});

it("announces an error right away", () => {
  render(<Notice tone="error">Sala cheia</Notice>);

  expect(screen.getByRole("alert").textContent).toBe("Sala cheia");
});
