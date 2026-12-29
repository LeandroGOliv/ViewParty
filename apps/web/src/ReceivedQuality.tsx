import styles from "./ReceivedQuality.module.css";
import { Select } from "./ui/Select.tsx";

/** The best version that this person accepts to receive of a stream. */
export type Limit = "auto" | "medium" | "low";

const OPTIONS: [Limit, string][] = [
  ["auto", "Qualidade automática"],
  ["medium", "Qualidade média"],
  ["low", "Qualidade baixa"],
];

type Props = {
  streamName: string;
  value: Limit;
  onChange: (limit: Limit) => void;
};

export function ReceivedQuality({ streamName, ...props }: Props) {
  return (
    <div className={styles.quality}>
      <Select
        label={`Qualidade recebida: ${streamName}`}
        hideLabel
        options={OPTIONS}
        {...props}
      />
    </div>
  );
}
