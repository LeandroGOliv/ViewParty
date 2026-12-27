import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { App } from "./App.tsx";
import { checkRoom, createRoom } from "./api.ts";

vi.mock("./session.ts", () => ({ enterRoom: vi.fn() }));
vi.mock("./api.ts", () => ({ createRoom: vi.fn(), checkRoom: vi.fn() }));

beforeEach(() => {
  history.replaceState(null, "", "/");
  vi.mocked(checkRoom).mockResolvedValue({
    status: "open",
    participants: 0,
    full: false,
  });
  vi.mocked(createRoom).mockResolvedValue({ status: "created", code: "abc" });
});

afterEach(cleanup);

const title = () => screen.getByRole("heading", { level: 1 }).textContent;

it("goes from a new room to its entrance, and back", async () => {
  render(<App />);
  fireEvent.change(screen.getByLabelText("Senha do grupo"), {
    target: { value: "senha" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Entrar na sala" }),
  );

  expect(location.pathname).toBe("/s/abc");
  expect(title()).toBe("Entrar na sala");

  await act(async () => {
    history.back();
    await new Promise((resolve) =>
      addEventListener("popstate", resolve, { once: true }),
    );
  });
  expect(title()).toBe("ViewParty");
});

it.each(["/s/abc", "/s/abc/"])("opens the room of %s", async (path) => {
  history.replaceState(null, "", path);
  render(<App />);

  expect(title()).toBe("Entrar na sala");
  await vi.waitFor(() => expect(checkRoom).toHaveBeenCalledWith("abc"));
});

it.each(["/", "/s/", "/other", "/s/a/b"])("opens the home at %s", (path) => {
  history.replaceState(null, "", path);
  render(<App />);

  expect(title()).toBe("ViewParty");
});
