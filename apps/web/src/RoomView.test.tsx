import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { RoomEvent } from "livekit-client";
import { afterEach, expect, it, vi } from "vitest";
import { createFakeRoom } from "./fake-room.ts";
import { RoomView } from "./RoomView.tsx";

afterEach(cleanup);

const people = () =>
  within(screen.getByRole("list", { name: "Participantes" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

function setup() {
  const fake = createFakeRoom("Ana");
  const onLeave = vi.fn();
  render(<RoomView room={fake.room} code="abc" onLeave={onLeave} />);
  return { ...fake, onLeave };
}

it("shows the invite while the person is alone", () => {
  setup();

  expect(people()).toEqual(["AAna (você)"]);
  expect(
    screen.getByRole("heading", { name: "Só você por aqui" }),
  ).toBeDefined();
  expect(screen.getByText(`${location.origin}/s/abc`)).toBeDefined();
});

it("follows who comes and goes, in order of arrival", () => {
  const { add, emit, remove } = setup();

  act(() => {
    add("caio", "Caio", 3);
    add("bia", "Bia", 2);
    emit(RoomEvent.ParticipantConnected);
  });
  expect(people()).toEqual(["AAna (você)", "BBia", "CCaio"]);
  expect(
    screen.getByRole("heading", { name: "Ninguém está transmitindo" }),
  ).toBeDefined();

  act(() => {
    remove("bia");
    emit(RoomEvent.ParticipantDisconnected);
  });
  expect(people()).toEqual(["AAna (você)", "CCaio"]);
});

it("warns while it reconnects", () => {
  const { emit } = setup();
  const warning = () => screen.queryByText("Reconectando…");
  expect(warning()).toBeNull();

  act(() => emit(RoomEvent.SignalReconnecting));
  expect(warning()).not.toBeNull();
  act(() => emit(RoomEvent.Reconnected));
  expect(warning()).toBeNull();

  act(() => emit(RoomEvent.Reconnecting));
  expect(warning()).not.toBeNull();
});

it("leaves when asked to", () => {
  const { onLeave } = setup();

  fireEvent.click(screen.getByRole("button", { name: "Sair" }));
  expect(onLeave).toHaveBeenCalledOnce();
});

it("shows everyone the same order when two people arrive together", () => {
  const { add, emit } = setup();

  act(() => {
    // The arrival of "me", who is Ana, has the same time.
    add("z", "Zeca", 1);
    add("a", "Bia", 1);
    emit(RoomEvent.ParticipantConnected);
  });
  expect(people()).toEqual(["BBia", "AAna (você)", "ZZeca"]);
});
