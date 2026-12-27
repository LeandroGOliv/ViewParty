import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TextField } from "./TextField.tsx";

afterEach(cleanup);

it("is found by its label and reports what is typed", () => {
  const onChange = vi.fn((event) => event.target.value);
  render(<TextField label="Seu apelido" onChange={onChange} />);

  fireEvent.change(screen.getByLabelText("Seu apelido"), {
    target: { value: "Bia" },
  });

  expect(onChange).toHaveReturnedWith("Bia");
});

it("is valid while there is no error", () => {
  render(<TextField label="Seu apelido" />);

  const input = screen.getByLabelText("Seu apelido");
  expect(input.getAttribute("aria-invalid")).not.toBe("true");
  expect(input.hasAttribute("aria-describedby")).toBe(false);
});

it("announces its error and links it to the input", () => {
  const { rerender } = render(<TextField label="Senha do grupo" />);
  rerender(<TextField label="Senha do grupo" error="Senha incorreta" />);

  const input = screen.getByLabelText("Senha do grupo");
  const alert = screen.getByRole("alert");
  expect(alert.textContent).toBe("Senha incorreta");
  expect(input.getAttribute("aria-invalid")).toBe("true");
  expect(input.getAttribute("aria-describedby")).toBe(alert.id);
});

it("keeps two fields apart", () => {
  render(
    <>
      <TextField label="Senha do grupo" error="Senha incorreta" />
      <TextField label="Seu apelido" error="Apelido vazio" />
    </>,
  );

  const input = screen.getByLabelText("Seu apelido");
  const description = input.getAttribute("aria-describedby") ?? "";
  expect(document.getElementById(description)?.textContent).toBe(
    "Apelido vazio",
  );
});
