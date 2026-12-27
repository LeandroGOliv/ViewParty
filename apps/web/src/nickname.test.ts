import { expect, it } from "vitest";
import { findNicknameProblem } from "./nickname.ts";

it.each(["Ana", "  Ana Lu  ", "x".repeat(24), "🎮"])("accepts %j", (name) => {
  expect(findNicknameProblem(name)).toBeUndefined();
});

it("refuses an empty nickname", () => {
  for (const nickname of ["", "   "]) {
    expect(findNicknameProblem(nickname)).toBe(
      "Escreva um apelido para entrar.",
    );
  }
});

it("refuses a nickname that is too long", () => {
  expect(findNicknameProblem("x".repeat(25))).toBe(
    "Use um apelido de até 24 caracteres.",
  );
});
