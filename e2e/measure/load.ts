import { spawn } from "node:child_process";
import { cpus } from "node:os";

const FIELDS = [
  "utilization.gpu",
  "utilization.encoder",
  "utilization.decoder",
];

/** Watches the whole computer. Only NVIDIA cards tell their use. */
export function watchLoad() {
  const readings: number[][] = [];
  const card = spawn("nvidia-smi", [
    `--query-gpu=${FIELDS.join()}`,
    "--format=csv,noheader,nounits",
    "--loop=1",
  ]);
  card.on("error", () => {});
  card.stdout.on("data", (data: Buffer) => {
    const numbers = data.toString().trim().split(", ").map(Number);
    if (numbers.length === FIELDS.length) readings.push(numbers);
  });
  const before = readProcessor();

  return () => {
    card.kill();
    const after = readProcessor();
    const [graphics, encoder, decoder] = FIELDS.map((_field, index) =>
      average(readings.map((reading) => reading[index] ?? 0)),
    );
    return {
      processor:
        100 * (1 - (after.idle - before.idle) / (after.all - before.all)),
      graphics,
      encoder,
      decoder,
    };
  };
}

function readProcessor() {
  let idle = 0;
  let all = 0;
  for (const { times } of cpus()) {
    idle += times.idle;
    all += times.user + times.nice + times.sys + times.idle + times.irq;
  }
  return { idle, all };
}

export const average = (numbers: number[]) =>
  numbers.length === 0
    ? undefined
    : numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
