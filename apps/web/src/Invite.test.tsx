import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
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

it("takes the message away when it is over the page", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  vi.stubGlobal("navigator", { clipboard: { writeText: async () => {} } });
  render(<Invite code="abc" compact />);
  await act(async () => fireEvent.click(screen.getByRole("button")));
  expect(screen.getByRole("status").textContent).toBe("Link copiado.");

  act(() => vi.advanceTimersByTime(5000));
  expect(screen.getByRole("status").textContent).toBe("");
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
