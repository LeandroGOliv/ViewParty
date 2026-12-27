import { expect, it } from "vitest";
import { assignColors } from "./colors.ts";

it("gives each person a color, in order", () => {
  expect([...assignColors(new Map(), ["ana", "bia"])]).toEqual([
    ["ana", 1],
    ["bia", 2],
  ]);
});

it("keeps the color of who stays and reuses the color of who left", () => {
  const before = assignColors(new Map(), ["ana", "bia", "caio"]);

  expect([...assignColors(before, ["bia", "caio", "duda"])]).toEqual([
    ["bia", 2],
    ["caio", 3],
    ["duda", 1],
  ]);
});

it("repeats colors when there are more than six people", () => {
  const people = ["a", "b", "c", "d", "e", "f", "g", "h"];

  expect([...assignColors(new Map(), people).values()]).toEqual([
    1, 2, 3, 4, 5, 6, 1, 2,
  ]);
});
