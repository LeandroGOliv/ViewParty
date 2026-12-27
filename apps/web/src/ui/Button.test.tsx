import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Button } from "./Button.tsx";

afterEach(cleanup);

it("runs its action when clicked", () => {
  const onClick = vi.fn();
  render(<Button onClick={onClick}>Copiar link</Button>);

  fireEvent.click(screen.getByRole("button", { name: "Copiar link" }));

  expect(onClick).toHaveBeenCalledOnce();
});

it("submits a form only when asked to", () => {
  const onSubmit = vi.fn((event) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button>Copiar link</Button>
      <Button type="submit">Criar sala</Button>
    </form>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Copiar link" }));
  expect(onSubmit).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Criar sala" }));
  expect(onSubmit).toHaveBeenCalledOnce();
});

it("explains why it is blocked, and does nothing", () => {
  const onClick = vi.fn();
  const onSubmit = vi.fn((event) => event.preventDefault());
  render(
    <form onSubmit={onSubmit}>
      <Button type="submit" onClick={onClick} blockedReason="Já há duas telas">
        Mostrar tela
      </Button>
    </form>,
  );
  const button = screen.getByRole("button", { name: "Mostrar tela" });

  // Not the native attribute, which would take it out of the keyboard's reach.
  expect(button.hasAttribute("disabled")).toBe(false);
  expect(button.getAttribute("aria-disabled")).toBe("true");
  const description = button.getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(description)?.textContent).toBe(
    "Já há duas telas",
  );

  fireEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
  expect(onSubmit).not.toHaveBeenCalled();
});
