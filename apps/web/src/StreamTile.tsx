import {
  type RemoteTrackPublication,
  type Track,
  VideoQuality,
} from "livekit-client";
import { type RefObject, useEffect, useRef, useState } from "react";
import { type Limit, ReceivedQuality } from "./ReceivedQuality.tsx";
import { StreamSound } from "./StreamSound.tsx";
import styles from "./StreamTile.module.css";
import { IconButton } from "./ui/IconButton.tsx";
import { useFloating } from "./use-floating.ts";
import { useKeys } from "./use-keys.ts";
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
  /** Hides what is over the picture of the stage. */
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
  const video = useRef<HTMLVideoElement>(null);
  const isThumbnail = Boolean(onPick);
  const { active: isFloating, toggle: toggleFloating } = useFloating(video);
  const [limit, setLimit] = useState<Limit>("auto");
  const best = isThumbnail && !isFloating ? "low" : limit;
  const { nickname, isMe, color } = stream.person;
  const isCamera = stream.kind === "camera";
  const kind = isCamera ? "Câmera" : "Tela";
  const name = isMe ? `${nickname} (você)` : nickname;

  const { publication } = stream;
  useEffect(() => {
    if (isMe) return;
    const received = publication as RemoteTrackPublication;
    if (best === "low") received.setVideoQuality(VideoQuality.LOW);
    else if (best === "medium") received.setVideoQuality(VideoQuality.MEDIUM);
    // Not the high quality: a small window that is shared may have no version of that name,
    // and LiveKit would then ignore the size of the video on this page.
    else received.setVideoDimensions(ANY_SIZE);
  }, [publication, isMe, best]);

  useKeys((key) => {
    if (key === "p" && !isThumbnail) toggleFloating?.();
  });

  const touchedHidden = useRef(false);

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
        <Video
          video={video}
          track={stream.track}
          isOwnCamera={isCamera && isMe}
          isFloating={isFloating && !isMe}
        />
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
      <figcaption
        className={`${styles.caption} ${idle && !isThumbnail ? styles.hidden : ""}`}
        // The first touch only shows the controls, without pressing what nobody sees.
        onPointerDownCapture={({ currentTarget, pointerType }) => {
          touchedHidden.current =
            pointerType === "touch" &&
            getComputedStyle(currentTarget).opacity === "0";
        }}
        onClickCapture={(event) => {
          if (!touchedHidden.current) return;
          touchedHidden.current = false;
          event.preventDefault();
          event.stopPropagation();
        }}
      >
        {stream.hasSound && !isMe && (
          <StreamSound
            track={stream.sound}
            nickname={nickname}
            onStage={!isThumbnail}
          />
        )}
        <b className={styles.name}>{name}</b>
        {!isThumbnail && <span className={styles.kind}>{kind}</span>}
        {!isCamera && (isMe || !stream.hasSound) && (
          <span className={styles.kind}>
            {stream.hasSound ? "Com som" : "Sem som"}
          </span>
        )}
        {!isThumbnail && (
          <div className={styles.actions}>
            {!isMe && (
              <ReceivedQuality
                streamName={`${kind} de ${name}`}
                value={limit}
                onChange={setLimit}
              />
            )}
            {toggleFloating && (
              <IconButton
                icon="floating"
                label={
                  isFloating
                    ? "Fechar picture-in-picture"
                    : "Abrir picture-in-picture"
                }
                tipAt="above-end"
                shortcut="P"
                variant="plain"
                onClick={toggleFloating}
              />
            )}
            {onToggleFull && (
              <IconButton
                icon={isFull ? "leaveFullscreen" : "fullscreen"}
                label={isFull ? "Sair da tela cheia" : "Tela cheia"}
                tipAt="above-end"
                shortcut="F"
                variant="plain"
                onClick={onToggleFull}
              />
            )}
          </div>
        )}
      </figcaption>
    </figure>
  );
}

type VideoProps = {
  video: RefObject<HTMLVideoElement | null>;
  track: Track | undefined;
  isOwnCamera: boolean;
  /** In the floating window, of someone else. */
  isFloating: boolean;
};

/** Black until the track arrives. */
function Video({ video, track, isOwnCamera, isFloating }: VideoProps) {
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
  }, [video, track]);

  return (
    <video
      ref={video}
      className={`${styles.video} ${mirrored ? styles.mirrored : ""} ${isFloating ? styles.floating : ""}`}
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
