import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Room } from "livekit-client";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkRoom } from "./api.ts";
import { RoomPage } from "./RoomPage.tsx";
import { enterRoom } from "./session.ts";
import { recall, remember } from "./storage.ts";

vi.mock("./api.ts", () => ({ checkRoom: vi.fn() }));
vi.mock("./session.ts", () => ({ enterRoom: vi.fn() }));

const disconnect = vi.fn(async () => {});
const room = { disconnect } as unknown as Room;

beforeEach(() => {
  disconnect.mockClear();
  vi.mocked(enterRoom).mockReset();
  vi.mocked(enterRoom).mockResolvedValue({ status: "entered", room });
  vi.mocked(checkRoom).mockResolvedValue({
    status: "open",
    participants: 2,
    full: false,
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const field = () => screen.getByLabelText<HTMLInputElement>("Seu apelido");
const enter = () =>
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

function typeAndEnter(nickname: string) {
  fireEvent.change(field(), { target: { value: nickname } });
  enter();
}

it("enters with a nickname and remembers it", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("  Ana ");

  await screen.findByRole("heading", { name: "Você está na sala" });
  expect(enterRoom).toHaveBeenCalledExactlyOnceWith("abc", "Ana");
  expect(recall("nickname")).toBe("Ana");
  expect(screen.getByText(`${location.origin}/s/abc`)).toBeDefined();
});

it("fills in the last nickname", async () => {
  remember("nickname", "Bia");
  render(<RoomPage code="abc" />);

  expect(field().value).toBe("Bia");
  enter();
  await vi.waitFor(() => expect(enterRoom).toHaveBeenCalledWith("abc", "Bia"));
});

it.each([
  ["", "Escreva um apelido para entrar."],
  ["x".repeat(25), "Use um apelido de até 24 caracteres."],
])("refuses the nickname %j", (nickname, message) => {
  render(<RoomPage code="abc" />);
  typeAndEnter(nickname);

  expect(screen.getByText(message)).toBeDefined();
  expect(document.activeElement).toBe(field());
  expect(enterRoom).not.toHaveBeenCalled();
});

it("says that the room is gone as soon as the link opens", async () => {
  vi.mocked(checkRoom).mockResolvedValue({ status: "gone" });
  render(<RoomPage code="abc" />);

  await screen.findByRole("heading", { name: "Esta sala não existe mais" });
  expect(
    screen.getByRole("button", { name: "Criar outra sala" }),
  ).toBeDefined();
});

it("says that the room is full, and lets the person try again", async () => {
  vi.mocked(checkRoom).mockResolvedValueOnce({
    status: "open",
    participants: 6,
    full: true,
  });
  render(<RoomPage code="abc" />);

  await screen.findByRole("heading", { name: "Sala cheia" });
  fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));

  await screen.findByRole("heading", { name: "Entrar na sala" });
  expect(checkRoom).toHaveBeenCalledTimes(2);
});

it.each([
  ["full", "Sala cheia"],
  ["gone", "Esta sala não existe mais"],
] as const)("explains that it is %s when entering", async (status, title) => {
  vi.mocked(enterRoom).mockResolvedValue({ status });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");

  await screen.findByRole("heading", { name: title });
});

it("keeps the form when the connection fails", async () => {
  vi.mocked(enterRoom).mockResolvedValueOnce({ status: "unavailable" });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");

  expect(await screen.findByText(/^Não foi possível entrar/)).toBeDefined();
  expect(field().value).toBe("Ana");
  enter();
  await screen.findByRole("heading", { name: "Você está na sala" });
});

it("shows the nickname refused by the server", async () => {
  vi.mocked(enterRoom).mockResolvedValue({ status: "invalid_nickname" });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");

  expect(
    await screen.findByText("Este apelido não pode ser usado. Tente outro."),
  ).toBeDefined();
});

it("leaves the room when the page changes", async () => {
  const { unmount } = render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await screen.findByRole("heading", { name: "Você está na sala" });

  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it("leaves the room when the page changes before the connection ends", async () => {
  let finish = (_result: { status: "entered"; room: Room }) => {};
  vi.mocked(enterRoom).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const { unmount } = render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  unmount();

  finish({ status: "entered", room });
  await vi.waitFor(() => expect(disconnect).toHaveBeenCalledOnce());
});

it("enters by itself for who has just created the room", async () => {
  // As in development, where React opens each page twice.
  render(
    <StrictMode>
      <RoomPage code="abc" nickname="Ana" />
    </StrictMode>,
  );
  expect(title()).toBe("Entrando na sala…");
  expect(screen.queryByLabelText("Seu apelido")).toBeNull();

  await screen.findByRole("heading", { name: "Você está na sala" });
  expect(disconnect).toHaveBeenCalledTimes(
    vi.mocked(enterRoom).mock.calls.length - 1,
  );
});

it("falls back to the entrance when a new room cannot be entered", async () => {
  remember("nickname", "Ana");
  vi.mocked(enterRoom).mockResolvedValueOnce({ status: "unavailable" });
  render(<RoomPage code="abc" nickname="Ana" />);

  expect(await screen.findByText(/^Não foi possível entrar/)).toBeDefined();
  expect(field().value).toBe("Ana");
  enter();
  await screen.findByRole("heading", { name: "Você está na sala" });
});
