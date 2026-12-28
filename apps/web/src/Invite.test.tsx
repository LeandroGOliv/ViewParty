import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Invite } from "./Invite.tsx";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const link = () => `${location.origin}/s/abc`;

function copyWith(clipboard: unknown) {
  vi.stubGlobal("navigator", { clipboard });
  render(<Invite code="abc" />);
  fireEvent.click(screen.getByRole("button", { name: "Copiar link" }));
}

it("copies the whole link", async () => {
  const writeText = vi.fn(async () => {});
  copyWith({ writeText });

  expect(await screen.findByText("Link copiado.")).toBeDefined();
  expect(writeText).toHaveBeenCalledExactlyOnceWith(link());
});

it.each([
  ["refuses", { writeText: () => Promise.reject(new Error("denied")) }],
  ["does not offer the clipboard", undefined],
])(
  "shows how to copy by hand when the browser %s",
  async (_case, clipboard) => {
    copyWith(clipboard);

    expect(
      await screen.findByText(
        "O navegador não deixou copiar. Selecione o link.",
      ),
    ).toBeDefined();
    expect(screen.getByText(link())).toBeDefined();
  },
);

it("reminds that the room has a password", async () => {
  vi.stubGlobal("navigator", { clipboard: { writeText: async () => {} } });
  render(<Invite code="abc" locked />);
  expect(screen.getByText(/^Esta sala tem senha/)).toBeDefined();

  fireEvent.click(screen.getByRole("button", { name: "Copiar link" }));
  expect(
    await screen.findByText("Link copiado. Mande a senha da sala também."),
  ).toBeDefined();
});
