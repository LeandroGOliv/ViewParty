import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/ui/tokens.css", "utf8");

function luminance(token: string): number {
  const hex = css.match(new RegExp(`--color-${token}: #([0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error(`Missing --color-${token}`);
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(one: string, other: string): number {
  const [dark = 0, light = 0] = [luminance(one), luminance(other)].sort(
    (a, b) => a - b,
  );
  return (light + 0.05) / (dark + 0.05);
}

const BACKGROUNDS = ["background", "surface", "raised"];
const PEOPLE = [1, 2, 3, 4, 5, 6].map((number) => `person-${number}`);

// WCAG AA: 4.5 for text, 3 for the edges of controls and the focus ring.
it.each([
  ...BACKGROUNDS.flatMap((background) => [
    ["text", background, 4.5] as const,
    ["text-muted", background, 4.5] as const,
    ["danger", background, 4.5] as const,
    ["focus", background, 3] as const,
  ]),
  ["accent", "background", 3] as const,
  ["accent", "surface", 3] as const,
  ["border", "background", 3] as const,
  ["border", "surface", 3] as const,
  ["on-accent", "accent", 4.5] as const,
  ...PEOPLE.flatMap((person) => [
    ["on-person", person, 4.5] as const,
    [person, "background", 3] as const,
  ]),
])("%s stands out from %s", (color, background, minimum) => {
  expect(contrast(color, background)).toBeGreaterThanOrEqual(minimum);
});
