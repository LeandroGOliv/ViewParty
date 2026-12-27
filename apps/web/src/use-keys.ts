import { useEffect } from "react";

/** Calls the function with each key that nothing else on the page is using. */
export function useKeys(onKey: (key: string) => void): void {
  useEffect(() => {
    function press(event: KeyboardEvent) {
      const { altKey, ctrlKey, key, metaKey, repeat, target } = event;
      if (altKey || ctrlKey || metaKey || repeat || isBusy(target)) return;
      onKey(key.toLowerCase());
    }
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  });
}

/** Fields use the keys themselves, and a dialog covers the page. */
function isBusy(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('input:not([type="range"]), select, textarea, dialog') !==
      null
  );
}
