import { type RefObject, useEffect, useState } from "react";

export type Floating = {
  active: boolean;
  /** Missing where the browser cannot do it. */
  toggle: (() => void) | undefined;
};

/** The small window of the browser that stays over the other programs. */
export function useFloating(
  target: RefObject<HTMLVideoElement | null>,
): Floating {
  const [active, setActive] = useState(false);

  useEffect(() => {
    const video = target.current;
    if (!video) return;
    const enter = () => setActive(true);
    const leave = () => {
      setActive(false);
      // Some browsers pause the video when the person closes its window. It may also have
      // just ended, and then nothing plays.
      video.play().catch(() => {});
    };
    video.addEventListener("enterpictureinpicture", enter);
    video.addEventListener("leavepictureinpicture", leave);
    return () => {
      video.removeEventListener("enterpictureinpicture", enter);
      video.removeEventListener("leavepictureinpicture", leave);
      // Chromium leaves the window open, with the last picture, after the video is gone.
      if (document.pictureInPictureElement === video) {
        document.exitPictureInPicture().catch(console.error);
      }
    };
  }, [target]);

  function toggle() {
    const change =
      document.pictureInPictureElement === target.current
        ? document.exitPictureInPicture()
        : target.current?.requestPictureInPicture();
    // The browser refuses it before the first picture, and then nothing changes.
    change?.catch(console.error);
  }

  return {
    active,
    toggle: document.pictureInPictureEnabled ? toggle : undefined,
  };
}
