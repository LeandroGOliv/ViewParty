import type { Track } from "livekit-client";
import { useEffect, useRef } from "react";
import { StreamSound } from "./StreamSound.tsx";
import styles from "./StreamTile.module.css";
import type { Stream } from "./use-room.ts";

export function StreamTile({ stream }: { stream: Stream }) {
  const { nickname, isMe, color } = stream.person;
  const isCamera = stream.kind === "camera";
  const kind = isCamera ? "Câmera" : "Tela";
  const name = isMe ? `${nickname} (você)` : nickname;

  return (
    <figure
      className={styles.tile}
      style={{ borderColor: `var(--color-person-${color})` }}
      aria-label={`${kind} de ${name}`}
    >
      <Video track={stream.track} mirrored={isCamera && isMe} />
      <figcaption className={styles.caption}>
        <b className={styles.name}>{name}</b>
        <span className={styles.kind}>{kind}</span>
        {!isCamera && (
          <div className={styles.sound}>
            {stream.hasSound && !isMe ? (
              <StreamSound track={stream.sound} nickname={nickname} />
            ) : (
              <span className={styles.kind}>
                {stream.hasSound ? "Com som" : "Sem som"}
              </span>
            )}
          </div>
        )}
      </figcaption>
    </figure>
  );
}

type VideoProps = {
  track: Track | undefined;
  /** As people expect to see themselves. The others see it as it is. */
  mirrored: boolean;
};

/** Black until the track arrives. */
function Video({ track, mirrored }: VideoProps) {
  const video = useRef<HTMLVideoElement>(null);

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
      autoPlay
      muted
      playsInline
    />
  );
}
