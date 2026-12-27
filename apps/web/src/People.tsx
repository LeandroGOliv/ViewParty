import styles from "./People.module.css";
import type { Person } from "./use-room.ts";

export function People({ people }: { people: Person[] }) {
  return (
    <ul className={styles.people} aria-label="Participantes">
      {people.map(({ participant, nickname, isMe, color }) => (
        <li key={participant.identity} className={styles.person}>
          <span
            className={styles.initial}
            style={{ background: `var(--color-person-${color})` }}
            aria-hidden="true"
          >
            {[...nickname][0]?.toUpperCase()}
          </span>
          <span className={styles.nickname}>
            {nickname}
            {isMe && " (você)"}
          </span>
        </li>
      ))}
    </ul>
  );
}
