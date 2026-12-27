import styles from "./QualitySelect.module.css";
import type { Quality } from "./quality.ts";

const LABELS: Record<Quality, string> = {
  "1080p60": "1080p, 60 quadros",
  "1080p30": "1080p, 30 quadros",
  "720p30": "720p, 30 quadros",
};

type Props = { value: Quality; onChange: (quality: Quality) => void };

export function QualitySelect({ value, onChange }: Props) {
  return (
    <label className={styles.field}>
      Qualidade
      <select
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value as Quality)}
      >
        {Object.entries(LABELS).map(([quality, label]) => (
          <option key={quality} value={quality}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
