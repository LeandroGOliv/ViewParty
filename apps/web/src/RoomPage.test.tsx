import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { DisconnectReason, type Room, RoomEvent } from "livekit-client";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { checkRoom } from "./api.ts";
import { createFakeRoom } from "./fake-room.ts";
import { RoomPage } from "./RoomPage.tsx";
import { recallSeat, rememberSeat } from "./seat.ts";
import { enterRoom } from "./session.ts";
import { recall, remember } from "./storage.ts";

vi.mock("./api.ts", () => ({ checkRoom: vi.fn() }));
vi.mock("./session.ts", () => ({ enterRoom: vi.fn() }));

let { room, disconnect, emit } = createFakeRoom();

beforeEach(() => {
  ({ room, disconnect, emit } = createFakeRoom());
  vi.mocked(enterRoom).mockReset();
  vi.mocked(enterRoom).mockResolvedValue({
    status: "entered",
    room,
    closesAt: Date.now() + 3_600_000,
  });
  vi.mocked(checkRoom).mockResolvedValue({
    status: "open",
    participants: 2,
    full: false,
    locked: false,
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
});

const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const field = () => screen.getByLabelText<HTMLInputElement>("Seu apelido");
const enter = () =>
  fireEvent.click(screen.getByRole("button", { name: "Entrar" }));

const findRoom = () => screen.findByRole("list", { name: "Participantes" });

function typeAndEnter(nickname: string) {
  fireEvent.change(field(), { target: { value: nickname } });
  enter();
}

it("enters with a nickname and remembers it", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("  Ana ");

  await findRoom();
  expect(enterRoom).toHaveBeenCalledExactlyOnceWith(
    "abc",
    "Ana",
    expect.any(String),
    "",
  );
  expect(recall("nickname")).toBe("Ana");
  expect(screen.getByText(`${location.origin}/s/abc`)).toBeDefined();
});

it("fills in the last nickname", async () => {
  remember("nickname", "Bia");
  render(<RoomPage code="abc" />);

  expect(field().value).toBe("Bia");
  enter();
  await vi.waitFor(() =>
    expect(enterRoom).toHaveBeenCalledWith(
      "abc",
      "Bia",
      expect.any(String),
      "",
    ),
  );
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
    locked: false,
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
  await findRoom();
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
  await findRoom();

  unmount();
  expect(disconnect).toHaveBeenCalledOnce();
});

it("leaves the room when the page changes before the connection ends", async () => {
  let finish = (_result: {
    status: "entered";
    room: Room;
    closesAt: number;
  }) => {};
  vi.mocked(enterRoom).mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const { unmount } = render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await vi.waitFor(() => expect(enterRoom).toHaveBeenCalled());
  unmount();

  finish({
    status: "entered",
    room,
    closesAt: Date.now() + 3_600_000,
  });
  await vi.waitFor(() => expect(disconnect).toHaveBeenCalledOnce());
});

it("comes back after a reload, with the same nickname and seat", async () => {
  const { unmount } = render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();
  unmount();

  render(<RoomPage code="abc" />);
  expect(screen.queryByLabelText("Seu apelido")).toBeNull();
  await findRoom();

  const [first, second] = vi.mocked(enterRoom).mock.calls;
  expect(second).toEqual(first);
});

it("does not come back to another room by itself", () => {
  rememberSeat({ code: "other", seat: "secret", nickname: "Ana" });
  render(<RoomPage code="abc" />);

  expect(field()).toBeDefined();
  expect(enterRoom).not.toHaveBeenCalled();
});

it("asks for a nickname in a copy of the tab", async () => {
  rememberSeat({ code: "abc", seat: "secret", nickname: "Ana" });
  vi.stubGlobal("navigator", {
    locks: { request: () => Promise.reject(new Error("in use")) },
  });
  render(<RoomPage code="abc" />);

  await screen.findByLabelText("Seu apelido");
  vi.unstubAllGlobals();
  typeAndEnter("Bia");

  await findRoom();
  expect(enterRoom).toHaveBeenCalledOnce();
  expect(vi.mocked(enterRoom).mock.calls[0]?.[2]).not.toBe("secret");
});

it("leaves, and may enter again without typing", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();
  fireEvent.click(screen.getByRole("button", { name: "Sair" }));

  await screen.findByRole("heading", { name: "Você saiu da sala" });
  expect(disconnect).toHaveBeenCalledOnce();
  // Reloading now must not bring the person back.
  expect(recallSeat("abc")).toBeNull();

  fireEvent.click(screen.getByRole("button", { name: "Entrar de novo" }));
  await findRoom();
  expect(vi.mocked(enterRoom).mock.lastCall?.[1]).toBe("Ana");
});

it("offers to try again when the connection is lost for good", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();

  act(() => emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE));
  await screen.findByRole("heading", { name: "A conexão caiu" });

  vi.mocked(enterRoom).mockResolvedValueOnce({ status: "unavailable" });
  fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  await screen.findByText(/^Ainda não deu certo/);

  fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  await findRoom();
  const calls = vi.mocked(enterRoom).mock.calls;
  expect(calls).toHaveLength(3);
  expect(calls[2]).toEqual(calls[0]);
});

/** What happens when a phone is locked and unlocked. */
function setVisible(visible: boolean) {
  vi.spyOn(document, "visibilityState", "get").mockReturnValue(
    visible ? "visible" : "hidden",
  );
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

it("comes back by itself when the phone is unlocked", async () => {
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();

  setVisible(false);
  act(() => emit(RoomEvent.Disconnected, DisconnectReason.CLIENT_INITIATED));
  await screen.findByRole("heading", { name: "A conexão caiu" });
  expect(enterRoom).toHaveBeenCalledOnce();

  setVisible(true);
  await findRoom();
  const calls = vi.mocked(enterRoom).mock.calls;
  expect(calls).toHaveLength(2);
  expect(calls[1]).toEqual(calls[0]);
});

it("comes back by itself when the internet returns", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();
  act(() => emit(RoomEvent.Disconnected, DisconnectReason.SIGNAL_CLOSE));
  await screen.findByRole("heading", { name: "A conexão caiu" });

  act(() => {
    window.dispatchEvent(new Event("online"));
  });
  await findRoom();
});

it("does not come back by itself after leaving", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();
  fireEvent.click(screen.getByRole("button", { name: "Sair" }));

  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(enterRoom).toHaveBeenCalledOnce();
});

it("explains that the browser cannot play the videos", async () => {
  vi.mocked(enterRoom).mockResolvedValue({ status: "unsupported" });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");

  expect(
    await screen.findByText(/^Este navegador não consegue abrir a sala/),
  ).toBeDefined();
});

it("says that the room is gone when it is closed", async () => {
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();

  act(() => emit(RoomEvent.Disconnected, DisconnectReason.ROOM_DELETED));
  await screen.findByRole("heading", { name: "Esta sala não existe mais" });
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

  await findRoom();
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
  await findRoom();
});

const passwordField = () =>
  screen.findByLabelText<HTMLInputElement>("Senha da sala");

it("asks for the password of a locked room, and keeps it for a reload", async () => {
  vi.mocked(checkRoom).mockResolvedValue({
    status: "open",
    participants: 1,
    full: false,
    locked: true,
  });
  vi.mocked(enterRoom).mockResolvedValueOnce({ status: "wrong_password" });
  render(<RoomPage code="abc" />);
  fireEvent.change(await passwordField(), { target: { value: "errada" } });
  typeAndEnter("Ana");

  expect(await screen.findByText(/^Senha incorreta/)).toBeDefined();
  expect(document.activeElement).toBe(await passwordField());

  fireEvent.change(await passwordField(), { target: { value: "sofá" } });
  enter();
  await findRoom();
  expect(vi.mocked(enterRoom).mock.lastCall?.[3]).toBe("sofá");
  expect(screen.getByText(/^Esta sala tem senha/)).toBeDefined();

  // The page goes away without leaving, as in a reload.
  cleanup();
  ({ room } = createFakeRoom());
  vi.mocked(enterRoom).mockResolvedValue({
    status: "entered",
    room,
    closesAt: Date.now() + 3_600_000,
  });
  render(<RoomPage code="abc" />);
  await findRoom();
  expect(vi.mocked(enterRoom).mock.lastCall?.[3]).toBe("sofá");
});

it("does not enter a locked room without a password", async () => {
  vi.mocked(checkRoom).mockResolvedValue({
    status: "open",
    participants: 1,
    full: false,
    locked: true,
  });
  render(<RoomPage code="abc" />);
  await passwordField();
  typeAndEnter("Ana");

  expect(screen.getByText("Digite a senha da sala.")).toBeDefined();
  expect(enterRoom).not.toHaveBeenCalled();
});

it("asks for the password when only the server knows about it", async () => {
  vi.mocked(checkRoom).mockResolvedValue({ status: "unavailable" });
  vi.mocked(enterRoom).mockResolvedValueOnce({ status: "password_required" });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");

  expect(await passwordField()).toBeDefined();
  expect(screen.getByText("Digite a senha da sala.")).toBeDefined();
});

it("explains a block after many wrong passwords", async () => {
  vi.mocked(enterRoom).mockResolvedValueOnce({ status: "too_many_attempts" });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");

  expect(await screen.findByText(/^Muitas tentativas/)).toBeDefined();
  expect(await passwordField()).toBeDefined();
});

it("who creates a locked room enters directly", async () => {
  render(<RoomPage code="abc" nickname="Ana" password="sofá" />);

  await findRoom();
  expect(vi.mocked(enterRoom).mock.lastCall?.[3]).toBe("sofá");
});

it("says that the time is over, and not that the room was empty", async () => {
  vi.mocked(enterRoom).mockResolvedValue({
    status: "entered",
    room,
    closesAt: Date.now() + 1000,
  });
  render(<RoomPage code="abc" />);
  typeAndEnter("Ana");
  await findRoom();

  act(() => emit(RoomEvent.Disconnected, DisconnectReason.ROOM_DELETED));
  await screen.findByRole("heading", { name: "O tempo desta sala acabou" });
  expect(
    screen.getByRole("button", { name: "Criar outra sala" }),
  ).toBeDefined();
});
