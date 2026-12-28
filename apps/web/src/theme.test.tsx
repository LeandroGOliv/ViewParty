import { readFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ThemeSwitch } from "./ThemeSwitch.tsx";

const root = document.documentElement;
const toggle = () => screen.getByRole("switch", { name: "Tema claro" });

/** What index.html runs before the page is drawn. */
function openPage() {
  const html = readFileSync("index.html", "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";
  new Function(script)();
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete root.dataset.theme;
});

it("starts dark", () => {
  openPage();
  render(<ThemeSwitch />);

  expect(root.dataset.theme).toBeUndefined();
  expect(toggle().getAttribute("aria-checked")).toBe("false");
});

it("changes the theme at once, and back", () => {
  render(<ThemeSwitch />);

  fireEvent.click(toggle());
  expect(root.dataset.theme).toBe("light");
  expect(toggle().getAttribute("aria-checked")).toBe("true");

  fireEvent.click(toggle());
  expect(root.dataset.theme).toBeUndefined();
  expect(toggle().getAttribute("aria-checked")).toBe("false");
});

it("is already light when the page opens again", () => {
  render(<ThemeSwitch />);
  fireEvent.click(toggle());
  cleanup();
  delete root.dataset.theme;

  openPage();
  expect(root.dataset.theme).toBe("light");
  render(<ThemeSwitch />);
  expect(toggle().getAttribute("aria-checked")).toBe("true");
});
