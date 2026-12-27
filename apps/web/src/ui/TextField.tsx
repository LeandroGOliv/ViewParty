import { type ComponentProps, useId } from "react";
import styles from "./TextField.module.css";

type Props = Omit<
  ComponentProps<"input">,
  "aria-describedby" | "aria-invalid" | "className" | "id"
> & {
  label: string;
  error?: string | undefined;
};

export function TextField({ label, error, ...props }: Props) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <input
        {...props}
        id={id}
        className={styles.input}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
      />
      {/* Always present: screen readers announce changes, not new regions. */}
      <p id={errorId} className={styles.error} role="alert">
        {error}
      </p>
    </div>
  );
}
