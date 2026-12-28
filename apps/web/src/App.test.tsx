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
import { navigate } from "./route.ts";
import { enterRoom } from "./session.ts";

vi.mock("./session.ts", () => ({ enterRoom: vi.fn() }));
vi.mock("./api.ts", () => ({ createRoom: vi.fn(), checkRoom: vi.fn() }));

beforeEach(() => {
  history.replaceState(null, "", "/");
  vi.mocked(checkRoom).mockResolvedValue({
    status: "open",
    participants: 0,
    full: false,
    locked: false,
  });
  vi.mocked(createRoom).mockResolvedValue({ status: "created", code: "abc" });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const title = () => screen.getByRole("heading", { level: 1 }).textContent;

async function goBack() {
  await act(async () => {
    history.back();
    await new Promise((resolve) =>
      addEventListener("popstate", resolve, { once: true }),
    );
  });
}

it("enters a new room directly, but only once", async () => {
  vi.mocked(enterRoom).mockResolvedValue({ status: "unavailable" });
  render(<App />);
  fireEvent.change(screen.getByLabelText("Seu apelido"), {
    target: { value: "Ana" },
  });
  fireEvent.change(screen.getByLabelText("Senha do grupo"), {
    target: { value: "senha" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));

  await vi.waitFor(() => expect(enterRoom).toHaveBeenCalledOnce());
  expect(vi.mocked(enterRoom).mock.calls[0]?.slice(0, 2)).toEqual([
    "abc",
    "Ana",
  ]);
  expect(location.pathname).toBe("/s/abc");
  await screen.findByRole("heading", { name: "Entrar na sala" });

  await goBack();
  expect(title()).toBe("ViewParty");

  act(() => navigate("/s/abc"));
  expect(title()).toBe("Entrar na sala");
  expect(enterRoom).toHaveBeenCalledOnce();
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
