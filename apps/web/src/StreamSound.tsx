import type { Track } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import styles from "./StreamSound.module.css";
import { Button } from "./ui/Button.tsx";

type Props = { track: Track | undefined; nickname: string };

/** Plays the sound of one stream, at a volume that is only this person's. */
export function StreamSound({ track, nickname }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [volume, setVolume] = useState(100);
  const [muted, setMuted] = useState(false);
  const [canChange] = useState(canChangeVolume);

  useEffect(() => {
    const element = audio.current;
    if (!track || !element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);

  useEffect(() => {
    if (!audio.current) return;
    audio.current.volume = volume / 100;
    audio.current.muted = muted;
  }, [volume, muted]);

  return (
    <div className={styles.sound}>
      {/* biome-ignore lint/a11y/useMediaCaption: live sound has no captions. */}
      <audio ref={audio} autoPlay />
      <Button
        aria-label={`${muted ? "Ativar som de" : "Silenciar"} ${nickname}`}
        onClick={() => setMuted(!muted)}
      >
        {muted ? "Ativar som" : "Silenciar"}
      </Button>
      {canChange && (
        <input
          className={styles.volume}
          type="range"
          min={0}
          max={100}
          value={volume}
          aria-label={`Volume de ${nickname}`}
          onChange={(event) => setVolume(Number(event.target.value))}
        />
      )}
    </div>
  );
}

/** On an iPhone the change is ignored: only the buttons of the phone do it. */
function canChangeVolume(): boolean {
  const audio = document.createElement("audio");
  audio.volume = 0.5;
  return audio.volume === 0.5;
}
