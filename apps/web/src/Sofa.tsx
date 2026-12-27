import { useEffect, useState } from "react";
import styles from "./Sofa.module.css";

const SEATS = [1, 2, 3, 4, 5, 6];
const PAUSE = 1400;

export type Seats = number | "random";

/** Decoration. What it shows is always said in text too. */
export function Sofa({ seats }: { seats: Seats }) {
  const visitors = useVisitors(seats === "random");
  const isTaken = (seat: number) =>
    seats === "random" ? visitors.includes(seat) : seat <= seats;

  return (
    <div className={styles.sofa} aria-hidden="true">
      {SEATS.map((seat) => (
        <i
          key={seat}
          className={`${styles.seat} ${isTaken(seat) ? styles.taken : ""}`}
        />
      ))}
      <b className={styles.front} />
    </div>
  );
}

/** People who come and go, for a sofa that is not about any room. */
function useVisitors(active: boolean): number[] {
  const [visitors, setVisitors] = useState(() =>
    SEATS.toSorted(() => Math.random() - 0.5).slice(0, 3),
  );

  // biome-ignore lint/correctness/useExhaustiveDependencies: visitors is only the start.
  useEffect(() => {
    if (!active || prefersLessMotion()) return;
    let taken = visitors;
    let last: number | undefined;
    const timer = setInterval(() => {
      // Never empty, and never full.
      const movable = SEATS.filter(
        (seat) =>
          seat !== last &&
          (taken.includes(seat) ? taken.length > 2 : taken.length < 4),
      );
      const seat = movable[Math.floor(Math.random() * movable.length)];
      if (seat === undefined) return;
      taken = taken.includes(seat)
        ? taken.filter((other) => other !== seat)
        : [...taken, seat];
      last = seat;
      setVisitors(taken);
    }, PAUSE);
    return () => clearInterval(timer);
  }, [active]);

  return visitors;
}

function prefersLessMotion(): boolean {
  // Missing in the unit tests.
  return Boolean(
    globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
}
