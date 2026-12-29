import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createRoom } from "./api.ts";
import { Home } from "./Home.tsx";
import { recall, remember } from "./storage.ts";

vi.mock("./api.ts", () => ({ createRoom: vi.fn() }));

beforeEach(() => {
  onCreate.mockClear();
  remember("nickname", "Ana");
  vi.mocked(createRoom).mockReset();
  vi.mocked(createRoom).mockResolvedValue({ status: "created", code: "abc" });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const onCreate = vi.fn();
const nicknameField = () =>
  screen.getByLabelText<HTMLInputElement>("Seu apelido");
const passwordField = () => screen.queryByLabelText("Senha do grupo");
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));

function type(password: string) {
  fireEvent.change(screen.getByLabelText("Senha do grupo"), {
    target: { value: password },
  });
}

it("creates a room with a nickname, and remembers it and the password", async () => {
  localStorage.clear();
  render(<Home onCreate={onCreate} />);
  fireEvent.change(nicknameField(), { target: { value: "  Bia " } });
  type("senha");
  submit();

  await vi.waitFor(() =>
    expect(onCreate).toHaveBeenCalledExactlyOnceWith("abc", "Bia", ""),
  );
  expect(createRoom).toHaveBeenCalledExactlyOnceWith("senha", "");
  expect(recall("groupPassword")).toBe("senha");
  expect(recall("nickname")).toBe("Bia");
});

it("fills in the last nickname", () => {
  render(<Home onCreate={onCreate} />);

  expect(nicknameField().value).toBe("Ana");
});

it.each([
  ["", "Escreva um apelido para entrar."],
  ["x".repeat(25), "Use um apelido de até 24 caracteres."],
])("refuses the nickname %j before creating a room", (nickname, message) => {
  remember("groupPassword", "senha");
  render(<Home onCreate={onCreate} />);
  fireEvent.change(nicknameField(), { target: { value: nickname } });
  submit();

  expect(screen.getByText(message)).toBeDefined();
  expect(document.activeElement).toBe(nicknameField());
  expect(createRoom).not.toHaveBeenCalled();
});

it("does not open the room of someone who left the page", async () => {
  remember("groupPassword", "senha");
  const { unmount } = render(<Home onCreate={onCreate} />);
  submit();
  unmount();

  await vi.waitFor(() => expect(createRoom).toHaveBeenCalled());
  await Promise.resolve();
  expect(onCreate).not.toHaveBeenCalled();
});

it("does not ask for the password again", async () => {
  remember("groupPassword", "senha");
  render(<Home onCreate={onCreate} />);

  expect(passwordField()).toBeNull();
  submit();

  await vi.waitFor(() => expect(onCreate).toHaveBeenCalledOnce());
  expect(createRoom).toHaveBeenCalledExactlyOnceWith("senha", "");
});

it("refuses a wrong password and does not save it", async () => {
  vi.mocked(createRoom).mockResolvedValue({ status: "wrong_password" });
  render(<Home onCreate={onCreate} />);
  type("errada");
  submit();

  expect(await screen.findByText(/^Senha incorreta/)).toBeDefined();
  expect(document.activeElement).toBe(passwordField());
  expect(recall("groupPassword")).toBeNull();
});

it("discards the saved password when the group changes it", async () => {
  remember("groupPassword", "antiga");
  vi.mocked(createRoom).mockResolvedValueOnce({ status: "wrong_password" });
  render(<Home onCreate={onCreate} />);
  submit();

  expect(await screen.findByText(/^A senha do grupo mudou/)).toBeDefined();
  expect(recall("groupPassword")).toBeNull();

  type("nova");
  submit();
  await vi.waitFor(() => expect(onCreate).toHaveBeenCalledOnce());
  expect(recall("groupPassword")).toBe("nova");
});

it("asks for a password before calling the server", () => {
  render(<Home onCreate={onCreate} />);
  submit();

  expect(screen.getByText("Digite a senha do grupo.")).toBeDefined();
  expect(createRoom).not.toHaveBeenCalled();
});

it.each([
  [
    { status: "too_many_attempts", minutes: 1 } as const,
    "Muitas tentativas com senha errada. Tente de novo em 1 minuto.",
  ],
  [
    { status: "too_many_attempts", minutes: 15 } as const,
    "Muitas tentativas com senha errada. Tente de novo em 15 minutos.",
  ],
  [
    { status: "unavailable" } as const,
    "Não foi possível criar a sala agora. Tente de novo em instantes.",
  ],
])("explains %j and keeps the saved password", async (result, message) => {
  remember("groupPassword", "senha");
  vi.mocked(createRoom).mockResolvedValue(result);
  render(<Home onCreate={onCreate} />);
  submit();

  expect(await screen.findByText(message)).toBeDefined();
  expect(recall("groupPassword")).toBe("senha");
});

it("creates one room even when the button is pressed twice", async () => {
  remember("groupPassword", "senha");
  render(<Home onCreate={onCreate} />);
  submit();
  fireEvent.click(screen.getByRole("button"));

  await vi.waitFor(() => expect(onCreate).toHaveBeenCalledOnce());
  expect(createRoom).toHaveBeenCalledOnce();
});

it("creates a room with a password of its own, and does not remember it", async () => {
  remember("groupPassword", "senha");
  render(<Home onCreate={onCreate} />);
  fireEvent.change(screen.getByLabelText("Senha da sala (opcional)"), {
    target: { value: " sofá " },
  });
  submit();

  await vi.waitFor(() =>
    expect(onCreate).toHaveBeenCalledExactlyOnceWith("abc", "Ana", "sofá"),
  );
  expect(createRoom).toHaveBeenCalledExactlyOnceWith("senha", "sofá");
  expect(JSON.stringify({ ...localStorage })).not.toContain("sofá");
});
