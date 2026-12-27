import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { RoomEvent, Track } from "livekit-client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createFakeRoom, createFakeTrack } from "./fake-room.ts";
import { RoomView } from "./RoomView.tsx";
import {
  canShareScreen,
  startScreenShare,
  stopScreenShare,
} from "./screen-share.ts";

vi.mock("./screen-share.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./screen-share.ts")>()),
  canShareScreen: vi.fn(),
  startScreenShare: vi.fn(),
  stopScreenShare: vi.fn(),
}));

beforeEach(() => {
  vi.mocked(canShareScreen).mockReturnValue(true);
  vi.mocked(startScreenShare).mockReset();
  vi.mocked(startScreenShare).mockResolvedValue("started");
  vi.mocked(stopScreenShare).mockReset();
});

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

const screenOf = (nickname: string) =>
  screen.queryByRole("figure", { name: `Tela de ${nickname}` });
const shareButton = () =>
  screen.queryByRole("button", { name: /^(Mostrar|Parar) tela$/ });

it("shows the screens of the others, and the invite in the header", () => {
  const { add, emit, publish } = setup();
  const track = createFakeTrack();

  act(() => {
    add("bia", "Bia");
    publish("bia", Track.Source.ScreenShare, track);
    emit(RoomEvent.TrackSubscribed);
  });

  expect(screenOf("Bia")).not.toBeNull();
  const video = screenOf("Bia")?.querySelector("video");
  expect(track.attach).toHaveBeenCalledWith(video);
  expect(screen.queryByRole("heading", { level: 1 })).toBeNull();
  expect(screen.getByRole("button", { name: "Copiar link" })).toBeDefined();
});

it("removes a screen that ended", () => {
  const { add, emit, publish } = setup();
  const track = createFakeTrack();
  let end = () => {};
  act(() => {
    add("bia", "Bia");
    const stop = publish("bia", Track.Source.ScreenShare, track);
    end = () => stop();
    emit(RoomEvent.TrackSubscribed);
  });
  const video = screenOf("Bia")?.querySelector("video");

  act(() => {
    end();
    emit(RoomEvent.TrackUnpublished);
  });

  expect(screenOf("Bia")).toBeNull();
  expect(track.detach).toHaveBeenCalledWith(video);
});

it("starts and stops the person's own screen, with a preview", async () => {
  const { emit, publish, room } = setup();

  await act(async () => fireEvent.click(shareButton() as HTMLElement));
  expect(startScreenShare).toHaveBeenCalledExactlyOnceWith(room);

  act(() => {
    publish("me", Track.Source.ScreenShare);
    emit(RoomEvent.LocalTrackPublished);
  });
  expect(screenOf("Ana (você)")).not.toBeNull();
  expect(shareButton()?.textContent).toBe("Parar tela");

  fireEvent.click(shareButton() as HTMLElement);
  expect(stopScreenShare).toHaveBeenCalledExactlyOnceWith(room);
});

it("asks the browser only once at a time", async () => {
  vi.mocked(startScreenShare).mockReturnValue(new Promise(() => {}));
  setup();

  fireEvent.click(shareButton() as HTMLElement);
  fireEvent.click(shareButton() as HTMLElement);
  expect(startScreenShare).toHaveBeenCalledOnce();
});

it("blocks a third screen until one of them ends", () => {
  const { add, emit, publish } = setup();
  let end = () => {};
  act(() => {
    add("bia", "Bia");
    add("caio", "Caio");
    publish("bia", Track.Source.ScreenShare);
    const stop = publish("caio", Track.Source.ScreenShare);
    end = () => stop();
    emit(RoomEvent.TrackPublished);
  });

  expect(shareButton()?.getAttribute("aria-disabled")).toBe("true");
  expect(
    screen.getByText("Já há duas telas no ar. Espere uma terminar."),
  ).toBeDefined();
  fireEvent.click(shareButton() as HTMLElement);
  expect(startScreenShare).not.toHaveBeenCalled();

  act(() => {
    end();
    emit(RoomEvent.TrackUnpublished);
  });
  expect(shareButton()?.getAttribute("aria-disabled")).toBeNull();
});

it("lets who is sharing stop, even with two screens", () => {
  const { add, emit, publish } = setup();
  act(() => {
    add("bia", "Bia");
    publish("bia", Track.Source.ScreenShare);
    publish("me", Track.Source.ScreenShare);
    emit(RoomEvent.LocalTrackPublished);
  });

  expect(shareButton()?.textContent).toBe("Parar tela");
  expect(shareButton()?.getAttribute("aria-disabled")).toBeNull();
});

it("says nothing when the person cancels the choice", async () => {
  vi.mocked(startScreenShare).mockResolvedValue("canceled");
  setup();

  await act(async () => fireEvent.click(shareButton() as HTMLElement));
  expect(screen.queryByRole("alert")).toBeNull();

  await act(async () => fireEvent.click(shareButton() as HTMLElement));
  expect(startScreenShare).toHaveBeenCalledTimes(2);
});

it.each([
  ["denied", /bloqueou a captura de tela.*Libere/],
  ["failed", /^Não foi possível mostrar a tela/],
] as const)(
  "explains when sharing is %s, until it works",
  async (result, text) => {
    vi.mocked(startScreenShare).mockResolvedValueOnce(result);
    setup();

    await act(async () => fireEvent.click(shareButton() as HTMLElement));
    expect(screen.getByRole("alert").textContent).toMatch(text);

    await act(async () => fireEvent.click(shareButton() as HTMLElement));
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

it("only watches where the browser cannot capture a screen", () => {
  vi.mocked(canShareScreen).mockReturnValue(false);
  const { add, emit, publish } = setup();

  expect(shareButton()).toBeNull();
  expect(
    screen.getByText(
      "Este navegador não permite mostrar a tela, mas você pode assistir.",
    ),
  ).toBeDefined();

  act(() => {
    add("bia", "Bia");
    publish("bia", Track.Source.ScreenShare);
    emit(RoomEvent.TrackSubscribed);
  });
  expect(screenOf("Bia")).not.toBeNull();
});
