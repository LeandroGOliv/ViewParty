import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/ui/tokens.css", "utf8");

/** The colors of each theme, by the selector that sets them. */
const THEMES = {
  dark: css.match(/:root,\s*:fullscreen \{([^}]*)\}/)?.[1] ?? "",
  light: css.match(/:root\[data-theme="light"\] \{([^}]*)\}/)?.[1] ?? "",
};
type Theme = keyof typeof THEMES;

function luminance(theme: Theme, token: string): number {
  const hex = THEMES[theme].match(
    new RegExp(`--color-${token}: #([0-9a-f]{6});`),
  )?.[1];
  if (!hex) throw new Error(`Missing --color-${token} in ${theme}`);
  const [r = 0, g = 0, b = 0] = [0, 2, 4].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(theme: Theme, one: string, other: string): number {
  const [dark = 0, light = 0] = [
    luminance(theme, one),
    luminance(theme, other),
  ].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

const BACKGROUNDS = ["background", "surface", "raised"];
const PEOPLE = [1, 2, 3, 4, 5, 6].map((number) => `person-${number}`);

// WCAG AA: 4.5 for text, 3 for the edges of controls and the focus ring.
const RULES = [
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
  ["on-stop", "stop", 4.5] as const,
  ["stop", "background", 3] as const,
  ...PEOPLE.flatMap((person) => [
    ["on-person", person, 4.5] as const,
    [person, "background", 3] as const,
  ]),
];

it.each(
  (["dark", "light"] as const).flatMap((theme) =>
    RULES.map((rule) => [theme, ...rule] as const),
  ),
)(
  "in the %s theme, %s stands out from %s",
  (theme, color, background, minimum) => {
    expect(contrast(theme, color, background)).toBeGreaterThanOrEqual(minimum);
  },
);

it("every color has a value in both themes", () => {
  const names = (theme: Theme) => THEMES[theme].match(/--color-[\w-]+/g);
  expect(names("light")).toEqual(names("dark"));
});
