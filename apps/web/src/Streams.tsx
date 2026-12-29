import { type CSSProperties, useRef, useState } from "react";
import styles from "./Streams.module.css";
import { StreamTile } from "./StreamTile.tsx";
import { followStage, type Stage } from "./stage.ts";
import { useFullscreen, useIdle } from "./use-fullscreen.ts";
import { useKeys } from "./use-keys.ts";
import type { Stream } from "./use-room.ts";

/**
 * The stage and the thumbnails. A stream that goes to the stage only changes its place
 * in the layout: its elements stay, so the video does not start again.
 */
export function Streams({ streams }: { streams: Stream[] }) {
  const section = useRef<HTMLElement>(null);
  const { active: isFull, toggle: toggleFull } = useFullscreen(section);
  const idle = useIdle(section);
  const [saved, setStage] = useState<Stage>();
  const stage = followStage(
    saved,
    streams.map(({ id, kind, person }) => ({ id, kind, isMe: person.isMe })),
  );
  if (stage !== saved) setStage(stage);

  const pick = (id: string) => setStage({ id, chosen: true });

  useKeys((key) => {
    if (key === "f") toggleFull?.();
    const stream = streams[Number(key) - 1];
    if (stream) pick(stream.id);
  });

  const thumbnails = streams.length - 1;
  const columns = thumbnails > 3 ? 2 : Math.min(thumbnails, 1);
  const rows = Math.max(1, Math.ceil(thumbnails / Math.max(columns, 1)));
  return (
    <section
      ref={section}
      className={`${styles.streams} ${isFull && idle ? styles.idle : ""}`}
      aria-label="Transmissões"
    >
      <div
        className={styles.grid}
        data-columns={columns}
        style={{ "--rows": rows } as CSSProperties}
      >
        {streams.map((stream, index) => (
          <StreamTile
            key={stream.id}
            stream={stream}
            number={index + 1}
            onPick={stream.id === stage?.id ? undefined : () => pick(stream.id)}
            isFull={isFull}
            idle={idle}
            onToggleFull={toggleFull}
          />
        ))}
      </div>
    </section>
  );
}
