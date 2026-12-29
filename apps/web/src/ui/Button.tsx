import { type ComponentProps, useId } from "react";
import styles from "./Button.module.css";

type Props = Omit<
  ComponentProps<"button">,
  "aria-describedby" | "aria-disabled" | "className" | "disabled"
> & {
  /** Danger ends something. Plain is for what is over a video. */
  variant?: "primary" | "secondary" | "danger" | "plain";
  /** For an icon. See IconButton. */
  round?: boolean;
  /** Blocks the button and says why. It stays reachable by keyboard. */
  blockedReason?: string | undefined;
};

export function Button({
  variant = "secondary",
  round = false,
  type = "button",
  blockedReason,
  onClick,
  ...props
}: Props) {
  const reasonId = useId();
  const blocked = Boolean(blockedReason);

  return (
    <>
      <button
        {...props}
        type={type}
        className={`${styles.button} ${styles[variant] ?? ""} ${round ? styles.round : ""}`}
        aria-disabled={blocked || undefined}
        aria-describedby={blocked ? reasonId : undefined}
        onClick={blocked ? (event) => event.preventDefault() : onClick}
      />
      {blocked && (
        <span id={reasonId} className={styles.reason}>
          {blockedReason}
        </span>
      )}
    </>
  );
}
