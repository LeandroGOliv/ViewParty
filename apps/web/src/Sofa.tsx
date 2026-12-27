import styles from "./Sofa.module.css";

const SEATS = [1, 2, 3, 4, 5, 6];

/** Decoration. What it shows is always said in text too. */
export function Sofa({ seats }: { seats: number }) {
  return (
    <div className={styles.sofa} aria-hidden="true">
      {SEATS.map((seat) => (
        <i
          key={seat}
          className={`${styles.seat} ${seat <= seats ? styles.taken : ""}`}
        />
      ))}
      <b className={styles.front} />
    </div>
  );
}
