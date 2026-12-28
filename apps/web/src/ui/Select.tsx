import { useId } from "react";
import styles from "./Select.module.css";

type Props<Value extends string> = {
  label: string;
  /** For when the options explain themselves. Screen readers still say it. */
  hideLabel?: boolean;
  value: Value;
  options: [value: Value, text: string][];
  onChange: (value: Value) => void;
};

export function Select<Value extends string>({
  label,
  hideLabel = false,
  value,
  options,
  onChange,
}: Props<Value>) {
  const id = useId();

  return (
    <div className={styles.field}>
      {!hideLabel && <label htmlFor={id}>{label}</label>}
      <select
        id={id}
        aria-label={hideLabel ? label : undefined}
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value as Value)}
      >
        {options.map(([option, text]) => (
          <option key={option} value={option}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}
