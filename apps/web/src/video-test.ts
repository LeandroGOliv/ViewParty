// Technical page used only by the end-to-end tests. Vite serves it in development
// and leaves it out of the build. The address and the token come in the fragment.
import {
  type RemoteTrack,
  RemoteVideoTrack,
  Room,
  RoomEvent,
} from "livekit-client";

const status = find("status", HTMLParagraphElement);
const share = find("share", HTMLButtonElement);
const frames = find("frames", HTMLSpanElement);
const video = find("video", HTMLVideoElement);

const access = new URLSearchParams(location.hash.slice(1));
const room = new Room();

room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
  if (!(track instanceof RemoteVideoTrack)) return;
  track.attach(video);
  setInterval(async () => {
    const stats = await track.getReceiverStats();
    frames.textContent = String(stats?.framesDecoded ?? 0);
  }, 200);
});

share.addEventListener("click", async () => {
  try {
    await room.localParticipant.setScreenShareEnabled(true);
  } catch (error) {
    console.error(error);
    status.textContent = "Não foi possível compartilhar";
  }
});

try {
  await room.connect(access.get("url") ?? "", access.get("token") ?? "");
  status.textContent = "Conectado";
  share.disabled = false;
} catch (error) {
  console.error(error);
  status.textContent = "Não foi possível entrar";
}

function find<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing #${id}`);
  return element;
}
