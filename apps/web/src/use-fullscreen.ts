import { type RefObject, useEffect, useState } from "react";

type IPhoneVideo = HTMLVideoElement & { webkitEnterFullscreen(): void };

const IDLE_MS = 3000;

export type Fullscreen = {
  active: boolean;
  /** Missing where the browser cannot do it. */
  toggle: (() => void) | undefined;
};

export function useFullscreen(target: RefObject<Element | null>): Fullscreen {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const update = () =>
      setActive(
        target.current !== null &&
          document.fullscreenElement === target.current,
      );
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, [target]);

  function toggle() {
    const change = document.fullscreenElement
      ? document.exitFullscreen()
      : target.current?.requestFullscreen();
    // The browser may refuse it, and then nothing changes.
    change?.catch(console.error);
  }

  if (document.fullscreenEnabled) return { active, toggle };
  // An iPhone only does it with a video, and shows its own controls over it.
  if (!("webkitEnterFullscreen" in HTMLVideoElement.prototype)) {
    return { active, toggle: undefined };
  }
  return {
    active,
    toggle: () =>
      target.current
        ?.querySelector<IPhoneVideo>('[aria-current="true"] video')
        ?.webkitEnterFullscreen(),
  };
}

/** True after some time without pointing at the element, touching it or typing. */
export function useIdle(target: RefObject<HTMLElement | null>): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout>;
    const restart = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), IDLE_MS);
    };
    restart();
    element.addEventListener("pointermove", restart);
    element.addEventListener("pointerdown", restart);
    document.addEventListener("keydown", restart);
    return () => {
      clearTimeout(timer);
      element.removeEventListener("pointermove", restart);
      element.removeEventListener("pointerdown", restart);
      document.removeEventListener("keydown", restart);
    };
  }, [target]);

  return idle;
}
