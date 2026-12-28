import {
  type RemoteTrackPublication,
  type Track,
  VideoQuality,
} from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { StreamSound } from "./StreamSound.tsx";
import styles from "./StreamTile.module.css";
import { Button } from "./ui/Button.tsx";
import type { Stream } from "./use-room.ts";

/** Larger than any video, so the size on the page decides. */
const ANY_SIZE = { width: 7680, height: 4320 };

type Props = {
  stream: Stream;
  /** The key that puts it on the stage. */
  number: number;
  /** Missing in the one that is on the stage. */
  onPick: (() => void) | undefined;
  isFull: boolean;
  onToggleFull: (() => void) | undefined;
  /** Hides everything but the picture. */
  idle: boolean;
};

export function StreamTile({
  stream,
  number,
  onPick,
  isFull,
  onToggleFull,
  idle,
}: Props) {
  const tile = useRef<HTMLElement>(null);
  const isThumbnail = Boolean(onPick);
  const { nickname, isMe, color } = stream.person;
  const isCamera = stream.kind === "camera";
  const kind = isCamera ? "Câmera" : "Tela";
  const name = isMe ? `${nickname} (você)` : nickname;

  const { publication } = stream;
  useEffect(() => {
    if (isMe) return;
    const received = publication as RemoteTrackPublication;
    if (isThumbnail) received.setVideoQuality(VideoQuality.LOW);
    // Not the high quality: a small window that is shared may have no version of that name,
    // and LiveKit would then ignore the size of the video on this page.
    else received.setVideoDimensions(ANY_SIZE);
  }, [publication, isMe, isThumbnail]);

  return (
    <figure
      ref={tile}
      tabIndex={-1}
      className={`${styles.tile} ${isThumbnail ? styles.thumbnail : styles.stage}`}
      style={{ borderColor: `var(--color-person-${color})` }}
      aria-label={`${kind} de ${name}`}
      aria-current={!isThumbnail}
    >
      <div className={styles.picture}>
        <Video track={stream.track} isOwnCamera={isCamera && isMe} />
        {onPick && (
          <button
            type="button"
            className={styles.pick}
            aria-label={`Pôr no palco: ${kind} de ${name}`}
            aria-keyshortcuts={String(number)}
            onClick={() => {
              onPick();
              // This button is about to disappear.
              tile.current?.focus({ preventScroll: true });
            }}
          />
        )}
        {!isFull && (
          <span className={styles.number} aria-hidden="true">
            {number}
          </span>
        )}
      </div>
      <figcaption className={`${styles.caption} ${idle ? styles.hidden : ""}`}>
        <b className={styles.name}>{name}</b>
        <span className={styles.kind}>{kind}</span>
        <div className={styles.actions}>
          {!isCamera &&
            (stream.hasSound && !isMe ? (
              <StreamSound
                track={stream.sound}
                nickname={nickname}
                onStage={!isThumbnail}
              />
            ) : (
              <span className={styles.kind}>
                {stream.hasSound ? "Com som" : "Sem som"}
              </span>
            ))}
          {!isThumbnail && onToggleFull && (
            <Button onClick={onToggleFull} aria-keyshortcuts="F">
              {isFull ? "Sair da tela cheia" : "Tela cheia"}
            </Button>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

type VideoProps = {
  track: Track | undefined;
  isOwnCamera: boolean;
};

/** Black until the track arrives. */
function Video({ track, isOwnCamera }: VideoProps) {
  const video = useRef<HTMLVideoElement>(null);
  const [facesAway, setFacesAway] = useState(false);
  // As people expect to see themselves. The others see it as it is.
  const mirrored = isOwnCamera && !facesAway;

  useEffect(() => {
    const element = video.current;
    if (!track || !element) return;
    track.attach(element);
    return () => {
      track.detach(element);
    };
  }, [track]);

  return (
    <video
      ref={video}
      className={`${styles.video} ${mirrored ? styles.mirrored : ""}`}
      // Also happens when another camera takes the place of this one.
      onLoadedMetadata={() => setFacesAway(isBackCamera(track))}
      autoPlay
      muted
      playsInline
    />
  );
}

/** Phones tell the side of each camera. Webcams usually do not. */
function isBackCamera(track: Track | undefined): boolean {
  return track?.mediaStreamTrack.getSettings().facingMode === "environment";
}
