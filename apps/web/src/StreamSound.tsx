import type { Track } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import styles from "./StreamSound.module.css";
import { IconButton } from "./ui/IconButton.tsx";

type Props = {
  track: Track | undefined;
  nickname: string;
  onStage: boolean;
};

/**
 * Plays the sound of one stream, at a volume that is only this person's. Only the stage
 * is heard, until the person turns the sound of this stream on or off.
 */
export function StreamSound({ track, nickname, onStage }: Props) {
  const audio = useRef<HTMLAudioElement>(null);
  const [volume, setVolume] = useState(100);
  const [chosen, setChosen] = useState<"on" | "off">();
  const muted = chosen ? chosen === "off" : !onStage;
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
    if (audio.current) audio.current.volume = volume / 100;
  }, [volume]);

  // Comes after attaching, which turns the sound on.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each track is attached again.
  useEffect(() => {
    if (audio.current) audio.current.muted = muted;
  }, [track, muted]);

  return (
    <div className={styles.sound}>
      {/* biome-ignore lint/a11y/useMediaCaption: live sound has no captions. */}
      <audio
        ref={audio}
        autoPlay
        // LiveKit turns every sound on when the browser allows it to play.
        onVolumeChange={({ currentTarget }) => {
          if (currentTarget.muted !== muted) currentTarget.muted = muted;
        }}
      />
      <IconButton
        icon={muted ? "muted" : "sound"}
        label={`${muted ? "Ativar som de" : "Silenciar"} ${nickname}`}
        tip={muted ? "Ativar som" : "Silenciar"}
        tipAt="above-start"
        variant="plain"
        onClick={() => setChosen(muted ? "on" : "off")}
      />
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

/**
 * On an iPhone only the buttons of the phone do it. Trying a volume does not tell: Safari
 * shows the new one, and undoes it a moment later.
 */
function canChangeVolume(): boolean {
  try {
    return !document.createElement("audio").matches(":volume-locked");
  } catch {
    // An old browser does not know this selector.
    return true;
  }
}
