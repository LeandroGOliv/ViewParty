import { expect, it } from "vitest";
import { followStage, type StageStream } from "./stage.ts";

const theirScreen: StageStream = {
  id: "screen bia",
  kind: "screen",
  isMe: false,
};
const otherScreen: StageStream = {
  id: "screen caio",
  kind: "screen",
  isMe: false,
};
const theirCamera: StageStream = {
  id: "camera bia",
  kind: "camera",
  isMe: false,
};
const otherCamera: StageStream = {
  id: "camera caio",
  kind: "camera",
  isMe: false,
};
const myScreen: StageStream = { id: "screen me", kind: "screen", isMe: true };
const myCamera: StageStream = { id: "camera me", kind: "camera", isMe: true };

const chosen = (id: string) => ({ id, chosen: true });
const automatic = (id: string) => ({ id, chosen: false });

it("is empty without streams", () => {
  expect(followStage(undefined, [])).toBeUndefined();
  expect(followStage(chosen("screen bia"), [])).toBeUndefined();
});

it.each([
  ["a screen before a camera", [theirCamera, theirScreen], "screen bia"],
  ["someone else before the person", [myScreen, theirCamera], "camera bia"],
  [
    "the person's screen before their camera",
    [myCamera, myScreen],
    "screen me",
  ],
  ["the first among equals", [otherScreen, theirScreen], "screen caio"],
  ["the only one", [myCamera], "camera me"],
])("prefers %s", (_name, streams, id) => {
  expect(followStage(undefined, streams)).toEqual(automatic(id));
});

it("moves by itself only to something better", () => {
  const stage = automatic("camera caio");
  expect(followStage(stage, [theirCamera, otherCamera])).toBe(stage);
  expect(followStage(stage, [theirScreen, otherCamera])).toEqual(
    automatic("screen bia"),
  );
});

it("keeps what the person chose when something better starts", () => {
  const stage = chosen("camera me");
  expect(followStage(stage, [theirScreen, otherCamera, myCamera])).toBe(stage);
});

it("goes back to choosing by itself when the chosen one ends", () => {
  const after = followStage(chosen("screen bia"), [theirCamera, otherCamera]);
  expect(after).toEqual(automatic("camera bia"));
  expect(followStage(after, [otherScreen, theirCamera])).toEqual(
    automatic("screen caio"),
  );
});
