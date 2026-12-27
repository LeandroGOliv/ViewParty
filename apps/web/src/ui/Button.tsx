import { type ComponentProps, useId } from "react";
import styles from "./Button.module.css";

type Props = Omit<
  ComponentProps<"button">,
  "aria-describedby" | "aria-disabled" | "className" | "disabled"
> & {
  variant?: "primary" | "secondary";
  /** Blocks the button and says why. It stays reachable by keyboard. */
  blockedReason?: string | undefined;
};

export function Button({
  variant = "secondary",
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
        className={`${styles.button} ${variant === "primary" ? styles.primary : ""}`}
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
