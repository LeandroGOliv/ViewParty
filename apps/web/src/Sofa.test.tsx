import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import styles from "./Sofa.module.css";
import { Sofa } from "./Sofa.tsx";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The positions of the taken seats. */
function look(container: HTMLElement): number[] {
  return [...container.querySelectorAll(`.${styles.seat}`)].flatMap(
    (seat, index) =>
      seat.classList.contains(styles.taken ?? "") ? [index] : [],
  );
}

it("shows how many seats are taken, and stays still", () => {
  const { container } = render(<Sofa seats={2} />);
  expect(look(container)).toEqual([0, 1]);

  act(() => vi.advanceTimersByTime(60_000));
  expect(look(container)).toEqual([0, 1]);
});

it("moves one person at a time, in any seat", () => {
  const { container } = render(<Sofa seats="random" />);
  const used = new Set(look(container));
  let before = look(container);
  let last: number | undefined;
  expect(before).toHaveLength(3);

  for (let round = 0; round < 200; round++) {
    act(() => vi.advanceTimersToNextTimer());
    const after = look(container);
    const changed = [0, 1, 2, 3, 4, 5].filter(
      (seat) => before.includes(seat) !== after.includes(seat),
    );
    expect(changed).toHaveLength(1);
    // Who has just moved does not move again right away.
    expect(changed[0]).not.toBe(last);
    // Never empty, and never full.
    expect(after.length).toBeGreaterThanOrEqual(2);
    expect(after.length).toBeLessThanOrEqual(4);
    for (const seat of after) used.add(seat);
    last = changed[0];
    before = after;
  }
  expect(used.size).toBe(6);
});

it("stays still for who prefers less motion", () => {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: query === "(prefers-reduced-motion: reduce)",
  }));
  const { container } = render(<Sofa seats="random" />);
  const before = look(container);

  act(() => vi.advanceTimersByTime(60_000));
  expect(before).toHaveLength(3);
  expect(look(container)).toEqual(before);
});

it("stops when it leaves the screen", () => {
  const { unmount } = render(<Sofa seats="random" />);
  unmount();

  expect(vi.getTimerCount()).toBe(0);
});
