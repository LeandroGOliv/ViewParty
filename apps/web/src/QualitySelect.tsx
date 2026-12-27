import type { Quality } from "./quality.ts";
import { Select } from "./ui/Select.tsx";

const OPTIONS: [Quality, string][] = [
  ["1080p60", "1080p, 60 quadros"],
  ["1080p30", "1080p, 30 quadros"],
  ["720p30", "720p, 30 quadros"],
];

type Props = { value: Quality; onChange: (quality: Quality) => void };

export function QualitySelect(props: Props) {
  return <Select label="Qualidade" options={OPTIONS} {...props} />;
}
