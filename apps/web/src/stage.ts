export type StageStream = {
  id: string;
  kind: "screen" | "camera";
  isMe: boolean;
};

export type Stage = {
  id: string;
  /** By the person. Otherwise the stage may move to something better. */
  chosen: boolean;
};

/**
 * What the stage shows now, given what it was showing. Returns the same object when
 * nothing changes.
 */
export function followStage(
  stage: Stage | undefined,
  streams: StageStream[],
): Stage | undefined {
  const current = streams.find(({ id }) => id === stage?.id);
  if (current && stage?.chosen) return stage;

  let best = current;
  for (const stream of streams) {
    if (!best || rank(stream) < rank(best)) best = stream;
  }
  if (!best) return undefined;
  return best === current ? stage : { id: best.id, chosen: false };
}

/** The lowest goes first. People already see what they send, so it goes last. */
function rank({ kind, isMe }: StageStream): number {
  return (isMe ? 2 : 0) + (kind === "screen" ? 0 : 1);
}
