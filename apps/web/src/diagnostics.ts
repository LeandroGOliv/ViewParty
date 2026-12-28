/** What the browser tells about one version of a video. It leaves out what it hides. */
export type VideoStats = {
  id: string;
  direction: "sent" | "received";
  codec: string | undefined;
  width: number | undefined;
  height: number | undefined;
  framesPerSecond: number;
  bitsPerSecond: number | undefined;
  /** Since the previous report: captured but not encoded, or received but not shown. */
  lostFrames: number | undefined;
  /** The name of the encoder or decoder. */
  implementation: string | undefined;
  hardware: boolean | undefined;
  /** What makes the browser send less than asked. */
  limitedBy: string | undefined;
};

// The types of the browser leave most of these fields out.
type Entry = Record<string, unknown> & { id: string; timestamp: number };

export function describeVideo(
  report: RTCStatsReport,
  previous: RTCStatsReport | undefined,
): VideoStats[] {
  const described: VideoStats[] = [];
  report.forEach((entry: Entry) => {
    const sent = entry.type === "outbound-rtp";
    if (!sent && entry.type !== "inbound-rtp") return;
    if (entry.kind !== "video" || entry.active === false) return;

    const find = (id: unknown): Entry | undefined => report.get(String(id));
    /** How much a counter grew. */
    const growth = (now: Entry | undefined, field: string) => {
      const before = now && previous?.get(now.id)?.[field];
      const value = now?.[field];
      return typeof before === "number" && typeof value === "number"
        ? value - before
        : undefined;
    };

    const milliseconds = growth(entry, "timestamp");
    const bytes = growth(entry, sent ? "bytesSent" : "bytesReceived");
    const side = sent ? "encoder" : "decoder";
    described.push({
      id: entry.id,
      direction: sent ? "sent" : "received",
      codec: text(find(entry.codecId)?.mimeType)?.replace("video/", ""),
      width: number(entry.frameWidth),
      height: number(entry.frameHeight),
      framesPerSecond: number(entry.framesPerSecond) ?? 0,
      bitsPerSecond:
        milliseconds && bytes !== undefined
          ? (bytes * 8000) / milliseconds
          : undefined,
      lostFrames: sent
        ? subtract(
            growth(find(entry.mediaSourceId), "frames"),
            growth(entry, "framesEncoded"),
          )
        : growth(entry, "framesDropped"),
      implementation: text(entry[`${side}Implementation`]),
      hardware: sent
        ? boolean(entry.powerEfficientEncoder)
        : boolean(entry.powerEfficientDecoder),
      limitedBy: text(entry.qualityLimitationReason),
    });
  });
  return described;
}

function subtract(captured: number | undefined, encoded: number | undefined) {
  if (captured === undefined || encoded === undefined) return undefined;
  // The two counters are not read at exactly the same time.
  return Math.max(0, captured - encoded);
}

const text = (value: unknown) =>
  typeof value === "string" ? value : undefined;
const number = (value: unknown) =>
  typeof value === "number" ? value : undefined;
const boolean = (value: unknown) =>
  typeof value === "boolean" ? value : undefined;
