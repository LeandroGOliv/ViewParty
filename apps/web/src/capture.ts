import {
  ConnectionState,
  type LocalTrack,
  type Room,
  RoomEvent,
  type TrackPublishOptions,
} from "livekit-client";

/**
 * Asks for a camera or a screen, and sends it to the room. The person may leave while the
 * browser still asks for permission. LiveKit would then keep the capture on for 15 seconds,
 * waiting for a connection, so it is stopped here.
 */
export async function capture(
  room: Room,
  ask: () => Promise<LocalTrack[]>,
  options: TrackPublishOptions,
): Promise<void> {
  const tracks = await ask();
  const stop = () => {
    for (const track of tracks) track.stop();
  };
  if (room.state === ConnectionState.Disconnected) {
    stop();
    return;
  }

  room.on(RoomEvent.Disconnected, stop);
  try {
    await Promise.all(
      tracks.map((track) => room.localParticipant.publishTrack(track, options)),
    );
  } catch (error) {
    stop();
    throw error;
  } finally {
    room.off(RoomEvent.Disconnected, stop);
  }
}
