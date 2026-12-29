import { cleanup, fireEvent, renderHook } from "@testing-library/react";
import { flushSync } from "react-dom";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";
import { useKeys } from "./use-keys.ts";

afterEach(cleanup);

it("does not lose a key that also draws the page again", () => {
  const onKey = vi.fn();
  let rerender = () => {};
  // Like the controls of the stage, which come back with any key.
  const draw = () => flushSync(() => rerender());
  document.addEventListener("keydown", draw);
  onTestFinished(() => document.removeEventListener("keydown", draw));
  const hook = renderHook(() => useKeys((key) => onKey(key)));
  rerender = hook.rerender;

  fireEvent.keyDown(document.body, { key: "F" });
  expect(onKey).toHaveBeenCalledExactlyOnceWith("f");
});

it("calls the function of the last render", () => {
  const first = vi.fn();
  const last = vi.fn();
  const { rerender } = renderHook(({ onKey }) => useKeys(onKey), {
    initialProps: { onKey: first },
  });
  rerender({ onKey: last });

  fireEvent.keyDown(document.body, { key: "d" });
  expect(first).not.toHaveBeenCalled();
  expect(last).toHaveBeenCalledExactlyOnceWith("d");
});
