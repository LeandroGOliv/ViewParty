import { expect, it } from "vitest";
import { describeVideo } from "./diagnostics.ts";

const report = (...entries: { id: string }[]) =>
  new Map(
    entries.map((entry) => [entry.id, entry]),
  ) as unknown as RTCStatsReport;

const codec = { id: "c", type: "codec", mimeType: "video/AV1" };
const source = (timestamp: number, frames: number) => ({
  id: "s",
  type: "media-source",
  kind: "video",
  timestamp,
  frames,
});
const sent = (values: object) => ({
  id: "large",
  type: "outbound-rtp",
  kind: "video",
  codecId: "c",
  mediaSourceId: "s",
  active: true,
  frameWidth: 1920,
  frameHeight: 1080,
  framesPerSecond: 58,
  encoderImplementation: "NvEnc",
  powerEfficientEncoder: true,
  qualityLimitationReason: "cpu",
  ...values,
});

it("describes each version that is sent", () => {
  const before = report(
    codec,
    source(1000, 100),
    sent({ timestamp: 1000, bytesSent: 0, framesEncoded: 90 }),
  );
  const now = report(
    codec,
    source(3000, 220),
    sent({ timestamp: 3000, bytesSent: 2_000_000, framesEncoded: 205 }),
    sent({ id: "small", active: false, timestamp: 3000 }),
  );

  expect(describeVideo(now, before)).toEqual([
    {
      id: "large",
      direction: "sent",
      codec: "AV1",
      width: 1920,
      height: 1080,
      framesPerSecond: 58,
      bitsPerSecond: 8_000_000,
      // 120 were captured and 115 were encoded.
      lostFrames: 5,
      implementation: "NvEnc",
      hardware: true,
      limitedBy: "cpu",
    },
  ]);
});

it("describes what is received", () => {
  const received = (values: object) => ({
    id: "r",
    type: "inbound-rtp",
    kind: "video",
    codecId: "c",
    frameWidth: 640,
    frameHeight: 360,
    framesPerSecond: 30,
    decoderImplementation: "dav1d",
    powerEfficientDecoder: false,
    ...values,
  });
  const before = report(
    codec,
    received({ timestamp: 1000, bytesReceived: 1000, framesDropped: 2 }),
  );
  const now = report(
    codec,
    received({ timestamp: 2000, bytesReceived: 76_000, framesDropped: 5 }),
  );

  expect(describeVideo(now, before)).toEqual([
    {
      id: "r",
      direction: "received",
      codec: "AV1",
      width: 640,
      height: 360,
      framesPerSecond: 30,
      bitsPerSecond: 600_000,
      lostFrames: 3,
      implementation: "dav1d",
      hardware: false,
      limitedBy: undefined,
    },
  ]);
});

it("leaves out what the browser does not tell, or not yet", () => {
  const now = report(
    { ...source(1000, 1), kind: "audio" } as { id: string },
    { id: "r", type: "inbound-rtp", kind: "video", timestamp: 1000 } as {
      id: string;
    },
  );

  expect(describeVideo(now, undefined)).toEqual([
    { id: "r", direction: "received", framesPerSecond: 0 },
  ]);
});
