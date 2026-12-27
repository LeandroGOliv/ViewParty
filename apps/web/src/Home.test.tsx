import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createRoom } from "./api.ts";
import { Home } from "./Home.tsx";
import { recall, remember } from "./storage.ts";

vi.mock("./api.ts", () => ({ createRoom: vi.fn() }));

beforeEach(() => {
  vi.mocked(createRoom).mockReset();
  vi.mocked(createRoom).mockResolvedValue({ status: "created", code: "abc" });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const passwordField = () => screen.queryByLabelText("Senha do grupo");
const submit = () =>
  fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));

function type(password: string) {
  fireEvent.change(screen.getByLabelText("Senha do grupo"), {
    target: { value: password },
  });
}

it("creates a room, shows its link and saves the password", async () => {
  render(<Home />);
  type("senha");
  submit();

  await screen.findByRole("heading", { level: 1, name: "Sala criada" });
  expect(createRoom).toHaveBeenCalledExactlyOnceWith("senha");
  expect(screen.getByText(`${location.origin}/s/abc`)).toBeDefined();
  expect(recall("groupPassword")).toBe("senha");
});

it("does not ask for the password again", async () => {
  remember("groupPassword", "senha");
  render(<Home />);

  expect(passwordField()).toBeNull();
  submit();

  await screen.findByRole("heading", { name: "Sala criada" });
  expect(createRoom).toHaveBeenCalledExactlyOnceWith("senha");
});

it("refuses a wrong password and does not save it", async () => {
  vi.mocked(createRoom).mockResolvedValue({ status: "wrong_password" });
  render(<Home />);
  type("errada");
  submit();

  expect(await screen.findByText(/^Senha incorreta/)).toBeDefined();
  expect(document.activeElement).toBe(passwordField());
  expect(recall("groupPassword")).toBeNull();
});

it("discards the saved password when the group changes it", async () => {
  remember("groupPassword", "antiga");
  vi.mocked(createRoom).mockResolvedValueOnce({ status: "wrong_password" });
  render(<Home />);
  submit();

  expect(await screen.findByText(/^A senha do grupo mudou/)).toBeDefined();
  expect(recall("groupPassword")).toBeNull();

  type("nova");
  submit();
  await screen.findByRole("heading", { name: "Sala criada" });
  expect(recall("groupPassword")).toBe("nova");
});

it("asks for a password before calling the server", () => {
  render(<Home />);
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
  render(<Home />);
  submit();

  expect(await screen.findByText(message)).toBeDefined();
  expect(recall("groupPassword")).toBe("senha");
});

it("creates one room even when the button is pressed twice", async () => {
  remember("groupPassword", "senha");
  render(<Home />);
  submit();
  fireEvent.click(screen.getByRole("button"));

  await screen.findByRole("heading", { name: "Sala criada" });
  expect(createRoom).toHaveBeenCalledOnce();
});
