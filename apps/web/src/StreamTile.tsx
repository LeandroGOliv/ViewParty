import type { Track } from "livekit-client";
import { useEffect, useRef } from "react";
import { StreamSound } from "./StreamSound.tsx";
import styles from "./StreamTile.module.css";
import type { Stream } from "./use-room.ts";

export function StreamTile({ stream }: { stream: Stream }) {
  const { nickname, isMe, color } = stream.person;
  const name = isMe ? `${nickname} (você)` : nickname;

  return (
    <figure
      className={styles.tile}
      style={{ borderColor: `var(--color-person-${color})` }}
      aria-label={`Tela de ${name}`}
    >
      <Video track={stream.track} />
      <figcaption className={styles.caption}>
        <b className={styles.name}>{name}</b>
        <span className={styles.kind}>Tela</span>
        <div className={styles.sound}>
          {stream.hasSound && !isMe ? (
            <StreamSound track={stream.sound} nickname={nickname} />
          ) : (
            <span className={styles.kind}>
              {stream.hasSound ? "Com som" : "Sem som"}
            </span>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

/** Black until the track arrives. */
function Video({ track }: { track: Track | undefined }) {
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
    <video ref={video} className={styles.video} autoPlay muted playsInline />
  );
}
