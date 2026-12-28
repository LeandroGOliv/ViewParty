import { type ReactNode, useEffect, useRef } from "react";
import styles from "./Door.module.css";
import { type Seats, Sofa } from "./Sofa.tsx";
import { ThemeSwitch } from "./ThemeSwitch.tsx";

type Props = {
  title: string;
  text: string;
  /** How many of the six seats of the sofa are taken. Random when there is no room. */
  seats: Seats;
  /** For screens that replace another one, so that screen readers notice. */
  focusTitle?: boolean;
  children?: ReactNode;
};

/** The screens before and after the room. */
export function Door({ title, text, seats, focusTitle, children }: Props) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusTitle) heading.current?.focus();
  }, [focusTitle]);

  return (
    <main className={styles.door}>
      <div className={styles.scene}>
        <div>
          <h1 ref={heading} tabIndex={-1}>
            {title}
          </h1>
          <p className={styles.text}>{text}</p>
        </div>
        <Sofa seats={seats} />
      </div>
      {children && <div className={styles.panel}>{children}</div>}
      <div className={styles.theme}>
        <ThemeSwitch />
      </div>
    </main>
  );
}
