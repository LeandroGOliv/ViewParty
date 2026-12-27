import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Track, TrackPublication } from "livekit-client";
import { afterEach, expect, it } from "vitest";
import { createFakeTrack } from "./fake-room.ts";
import styles from "./StreamTile.module.css";
import { StreamTile } from "./StreamTile.tsx";
import type { Stream } from "./use-room.ts";

afterEach(cleanup);

function setup(kind: Stream["kind"], isMe: boolean, facingMode?: string) {
  const settings = { facingMode };
  const track = {
    ...createFakeTrack(),
    mediaStreamTrack: { getSettings: () => settings },
  } as unknown as Track;
  const person = { nickname: "Ana", isMe, color: 1 } as Stream["person"];
  render(
    <StreamTile
      stream={{
        id: "camera ana",
        kind,
        person,
        publication: { setVideoDimensions() {} } as unknown as TrackPublication,
        track,
        hasSound: false,
        sound: undefined,
      }}
      number={1}
      onPick={undefined}
      isFull={false}
      onToggleFull={undefined}
      idle={false}
    />,
  );
  const video = screen.getByRole("figure").querySelector("video");
  if (!video) throw new Error("no video");
  // The browser announces each new picture, also after changing the camera.
  const show = (facingMode?: string) => {
    settings.facingMode = facingMode;
    fireEvent.loadedMetadata(video);
  };
  show(facingMode);
  return {
    show,
    isMirrored: () => video.classList.contains(styles.mirrored ?? ""),
  };
}

it.each([
  ["the front camera of a phone", "user", true],
  ["a webcam, which does not tell its side", undefined, true],
  ["the back camera of a phone", "environment", false],
])("shows the person's own image from %s", (_name, facingMode, mirrored) => {
  expect(setup("camera", true, facingMode).isMirrored()).toBe(mirrored);
});

it("follows a change of camera on air", () => {
  const { isMirrored, show } = setup("camera", true, "user");

  show("environment");
  expect(isMirrored()).toBe(false);
  show("user");
  expect(isMirrored()).toBe(true);
});

it("never mirrors the others, nor a screen", () => {
  expect(setup("camera", false, "user").isMirrored()).toBe(false);
  cleanup();
  expect(setup("screen", true).isMirrored()).toBe(false);
});
