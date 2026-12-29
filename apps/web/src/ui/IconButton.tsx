import type { ComponentProps } from "react";
import { Button } from "./Button.tsx";
import { Icon, type IconName } from "./Icon.tsx";
import styles from "./IconButton.module.css";

type Props = Omit<
  ComponentProps<typeof Button>,
  "aria-keyshortcuts" | "aria-label" | "children" | "round"
> & {
  icon: IconName;
  /** What it does, for screen readers. */
  label: string;
  /** The same, for who points at it, when the place already tells the rest. */
  tip?: string;
  /** Where the tip fits. */
  tipAt?: "above" | "above-start" | "above-end" | "below";
  shortcut?: string;
};

export function IconButton({
  icon,
  label,
  tip = label,
  tipAt = "above",
  shortcut,
  ...props
}: Props) {
  return (
    <Button {...props} round aria-label={label} aria-keyshortcuts={shortcut}>
      <Icon name={icon} />
      <span className={styles.tip} data-at={tipAt} aria-hidden="true">
        {tip}
        {shortcut && ` (${shortcut})`}
      </span>
    </Button>
  );
}
