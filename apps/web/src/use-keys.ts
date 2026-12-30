import { useEffect, useEffectEvent } from "react";

/** Calls the function with each key that nothing else on the page is using. */
export function useKeys(onKey: (key: string) => void): void {
  const press = useEffectEvent((event: KeyboardEvent) => {
    const { altKey, ctrlKey, key, metaKey, repeat, target } = event;
    if (altKey || ctrlKey || metaKey || repeat || isBusy(target)) return;
    onKey(key.toLowerCase());
  });

  // Listens only once. Changing the listener at each render loses the key that made the page
  // render, when something else hears it first.
  useEffect(() => {
    const listen = (event: KeyboardEvent) => press(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, []);
}

/** Fields use the keys themselves, and a dialog covers the page. */
function isBusy(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('input:not([type="range"]), select, textarea, dialog') !==
      null
  );
}
