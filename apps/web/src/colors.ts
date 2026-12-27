/** Colors of the tokens `--color-person-1` to `--color-person-6`. */
export const COLOR_COUNT = 6;

/** Gives each person a color, without changing the color of who was already there. */
export function assignColors(
  previous: ReadonlyMap<string, number>,
  identities: string[],
): Map<string, number> {
  const uses = new Array<number>(COLOR_COUNT).fill(0);
  const colors = new Map<string, number>();
  const take = (identity: string, color: number) => {
    colors.set(identity, color);
    uses[color - 1] = (uses[color - 1] ?? 0) + 1;
  };

  for (const identity of identities) {
    const color = previous.get(identity);
    if (color !== undefined) take(identity, color);
  }
  for (const identity of identities) {
    if (!colors.has(identity)) {
      take(identity, uses.indexOf(Math.min(...uses)) + 1);
    }
  }
  return colors;
}
