import { type CSSProperties, useEffect, useRef, useState } from "react";
import styles from "./Streams.module.css";
import { StreamTile } from "./StreamTile.tsx";
import { followStage, type Stage } from "./stage.ts";
import { useFullscreen, useIdle } from "./use-fullscreen.ts";
import type { Stream } from "./use-room.ts";

/**
 * The stage and the thumbnails. A stream that goes to the stage only changes its place
 * in the layout: its elements stay, so the video does not start again.
 */
export function Streams({ streams }: { streams: Stream[] }) {
  const section = useRef<HTMLElement>(null);
  const { active: isFull, toggle: toggleFull } = useFullscreen(section);
  const idle = useIdle(isFull);
  const [saved, setStage] = useState<Stage>();
  const stage = followStage(
    saved,
    streams.map(({ id, kind, person }) => ({ id, kind, isMe: person.isMe })),
  );
  if (stage !== saved) setStage(stage);

  const pick = (id: string) => setStage({ id, chosen: true });

  useEffect(() => {
    function press(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat)
        return;
      if (isBusy(event.target)) return;
      if (event.key.toLowerCase() === "f") toggleFull?.();
      const stream = streams[Number(event.key) - 1];
      if (stream) setStage({ id: stream.id, chosen: true });
    }
    document.addEventListener("keydown", press);
    return () => document.removeEventListener("keydown", press);
  });

  const thumbnails = streams.length - 1;
  const columns = thumbnails > 3 ? 2 : Math.min(thumbnails, 1);
  const rows = Math.max(1, Math.ceil(thumbnails / Math.max(columns, 1)));
  return (
    <section
      ref={section}
      className={`${styles.streams} ${idle ? styles.idle : ""}`}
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

/** Fields use the keys themselves, and a dialog covers the stage. */
function isBusy(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('input:not([type="range"]), select, textarea, dialog') !==
      null
  );
}
