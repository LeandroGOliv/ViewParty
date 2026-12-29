import { createSocket, type Socket } from "node:dgram";
import type { Page } from "@playwright/test";

const LIVEKIT_UDP_PORT = 7882;
// As much as a small home router holds before it drops what arrives.
const QUEUE_SECONDS = 0.2;

/**
 * Makes one page receive its video through a relay with limited bandwidth. The network
 * conditions that the browser itself can simulate do not apply to video calls.
 * Returns how to close the relay.
 */
export async function limitDownload(page: Page, bitsPerSecond: number) {
  const bytesPerMs = bitsPerSecond / 8 / 1000;
  const relay = createSocket("udp4");
  // One connection to LiveKit for each connection of the page.
  const upstreams = new Map<number, Socket>();
  let freeAt = 0;

  relay.on("message", (packet, { port }) => {
    let upstream = upstreams.get(port);
    if (!upstream) {
      upstream = createSocket("udp4");
      upstreams.set(port, upstream);
      upstream.on("message", (answer) => {
        const now = performance.now();
        const start = Math.max(now, freeAt);
        if (start - now > QUEUE_SECONDS * 1000) return;
        freeAt = start + answer.length / bytesPerMs;
        setTimeout(() => {
          if (upstreams.size > 0) relay.send(answer, port, "127.0.0.1");
        }, freeAt - now);
      });
    }
    upstream.send(packet, LIVEKIT_UDP_PORT, "127.0.0.1");
  });
  await new Promise<void>((resolve) =>
    relay.bind(0, "127.0.0.1", () => resolve()),
  );

  await page.addInitScript(
    ([from, to]) => {
      // LiveKit would find a way straight to the page, without the limit.
      Object.defineProperty(RTCPeerConnection.prototype, "onicecandidate", {
        set() {},
      });
      // It also sends its addresses inside the descriptions, after the first one.
      const describe: (
        this: RTCPeerConnection,
        description: RTCSessionDescriptionInit,
      ) => Promise<void> = RTCPeerConnection.prototype.setRemoteDescription;
      RTCPeerConnection.prototype.setRemoteDescription = function (
        description: RTCSessionDescriptionInit,
      ): Promise<void> {
        const sdp = (description.sdp ?? "").replace(
          /^a=candidate:.*\r\n/gm,
          "",
        );
        return describe.call(this, { type: description.type, sdp });
      };
      const add: (
        this: RTCPeerConnection,
        candidate?: RTCIceCandidateInit | null,
      ) => Promise<void> = RTCPeerConnection.prototype.addIceCandidate;
      RTCPeerConnection.prototype.addIceCandidate = async function (
        candidate?: RTCIceCandidateInit | null,
      ): Promise<void> {
        const text = candidate?.candidate ?? "";
        if (text === "") return add.call(this, candidate);
        // Any other way to LiveKit would escape the limit.
        const address = ` ${text.split(" ")[4]} ${from} `;
        if (!text.includes(address)) return;
        await add.call(this, {
          ...candidate,
          candidate: text.replace(address, ` 127.0.0.1 ${to} `),
        });
      };
    },
    [LIVEKIT_UDP_PORT, relay.address().port] as const,
  );

  return () => {
    for (const upstream of upstreams.values()) upstream.close();
    upstreams.clear();
    relay.close();
  };
}
