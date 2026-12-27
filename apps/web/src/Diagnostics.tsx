import type { LocalVideoTrack, Track } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import styles from "./Diagnostics.module.css";
import { describeVideo, type VideoStats } from "./diagnostics.ts";
import { useKeys } from "./use-keys.ts";
import type { Stream } from "./use-room.ts";

const LIMITS: Record<string, string> = {
  bandwidth: "Internet",
  cpu: "Processador",
};

type Row = VideoStats & { stream: string };

/** Technical numbers of every video, for who knows that the D key shows them. */
export function Diagnostics({ streams }: { streams: Stream[] }) {
  const [open, setOpen] = useState(false);
  useKeys((key) => {
    if (key === "d") setOpen(!open);
  });
  return open && <Table streams={streams} />;
}

function Table({ streams }: { streams: Stream[] }) {
  const [rows, setRows] = useState<Row[]>([]);
  const latest = useRef(streams);
  latest.current = streams;

  useEffect(() => {
    let previous = new Map<string, RTCStatsReport>();
    let active = true;
    async function read() {
      const next = new Map<string, RTCStatsReport>();
      const found: Row[] = [];
      for (const { id, kind, person, track } of latest.current) {
        const name = `${kind === "camera" ? "Câmera" : "Tela"} de ${person.nickname}`;
        const reports = track ? await readReports(track) : [];
        for (const [index, report] of reports.entries()) {
          const key = `${id} ${index}`;
          next.set(key, report);
          for (const stats of describeVideo(report, previous.get(key))) {
            found.push({ ...stats, id: `${key} ${stats.id}`, stream: name });
          }
        }
      }
      if (!active) return;
      previous = next;
      setRows(found);
    }
    const timer = setInterval(() => read().catch(console.error), 1000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className={styles.diagnostics}>
      <table>
        <caption>Diagnóstico</caption>
        <thead>
          <tr>
            <th scope="col">Vídeo</th>
            <th scope="col">Sentido</th>
            <th scope="col">Codec</th>
            <th scope="col">Resolução</th>
            <th scope="col">Quadros/s</th>
            <th scope="col">Mbps</th>
            <th scope="col">Quadros perdidos/s</th>
            <th scope="col">Codificador</th>
            <th scope="col">Limite</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <th scope="row">{row.stream}</th>
              <td>{row.direction === "sent" ? "Enviando" : "Recebendo"}</td>
              <td>{row.codec ?? "?"}</td>
              <td>{row.width ? `${row.width}×${row.height}` : "?"}</td>
              <td>{Math.round(row.framesPerSecond)}</td>
              <td>{format(row.bitsPerSecond)}</td>
              <td>{row.lostFrames ?? "?"}</td>
              <td>
                {row.implementation ?? "?"}
                {row.hardware !== undefined &&
                  (row.hardware ? " (placa de vídeo)" : " (processador)")}
              </td>
              <td>{LIMITS[row.limitedBy ?? ""] ?? "-"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One report, and one more for each other codec that is sent at the same time. */
async function readReports(track: Track): Promise<RTCStatsReport[]> {
  // Only the tracks that are sent have them.
  const codecs = (track as LocalVideoTrack).simulcastCodecs?.values() ?? [];
  const others = [...codecs].map(({ sender }) => sender?.getStats());
  const reports = await Promise.all([track.getRTCStatsReport(), ...others]);
  return reports.filter((report) => report !== undefined);
}

function format(bitsPerSecond: number | undefined): string {
  return bitsPerSecond === undefined
    ? "?"
    : (bitsPerSecond / 1_000_000).toFixed(1).replace(".", ",");
}
