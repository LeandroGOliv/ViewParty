import { type ComponentProps, useId, useRef, useState } from "react";
import { IconButton } from "./IconButton.tsx";
import styles from "./Menu.module.css";

type Props<Value extends string> = Pick<
  ComponentProps<typeof IconButton>,
  "icon" | "label" | "tipAt" | "variant"
> & {
  title: string;
  value: Value;
  options: [value: Value, text: string][];
  onChange: (value: Value) => void;
};

/** A choice behind an icon. The browser closes it by Escape or by a click outside. */
export function Menu<Value extends string>({
  title,
  value,
  options,
  onChange,
  ...button
}: Props<Value>) {
  const id = useId();
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState({});

  /** It is drawn over the page, so nothing puts it next to its button. */
  function findPlace() {
    const opener = panel.current?.previousElementSibling;
    if (!opener) return;
    const { left, right, top } = opener.getBoundingClientRect();
    const { clientHeight, clientWidth } = document.documentElement;
    setPlace({
      bottom: clientHeight - top + 6,
      maxHeight: top - 12,
      ...(left < clientWidth / 2 ? { left } : { right: clientWidth - right }),
    });
  }

  return (
    <>
      <IconButton {...button} tip={title} popoverTarget={id} />
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the arrows choose without closing it. */}
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="radiogroup"
        aria-label={title}
        className={styles.menu}
        style={place}
        onBeforeToggle={findPlace}
        onClick={(event) => {
          // The keyboard also makes clicks, but without counting them.
          const option = (event.target as Element).closest("label");
          if (option && event.detail > 0) panel.current?.hidePopover();
        }}
      >
        <b className={styles.title} aria-hidden="true">
          {title}
        </b>
        {options.map(([option, text]) => (
          <label key={option} className={styles.option}>
            <input
              type="radio"
              name={id}
              className={styles.input}
              checked={option === value}
              onChange={() => onChange(option)}
            />
            {text}
          </label>
        ))}
      </div>
    </>
  );
}
