import { Menu } from "./ui/Menu.tsx";

/** The best version that this person accepts to receive of a stream. */
export type Limit = "auto" | "medium" | "low";

const OPTIONS: [Limit, string][] = [
  ["auto", "Automática"],
  ["medium", "Média"],
  ["low", "Baixa"],
];

type Props = {
  streamName: string;
  value: Limit;
  onChange: (limit: Limit) => void;
};

export function ReceivedQuality({ streamName, ...props }: Props) {
  return (
    <Menu
      icon="quality"
      variant="plain"
      label={`Qualidade recebida: ${streamName}`}
      title="Qualidade"
      options={OPTIONS}
      {...props}
    />
  );
}
