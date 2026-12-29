import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { RoomEvent, Track } from "livekit-client";
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from "vitest";
import {
  canUseCamera,
  findCameraSide,
  findCurrentCamera,
  flipCamera,
  listCameras,
  startCamera,
  stopCamera,
  switchCamera,
} from "./camera.ts";
import { createFakeRoom, createFakeTrack } from "./fake-room.ts";
import { changeQuality } from "./quality.ts";
import { RoomView } from "./RoomView.tsx";
import tileStyles from "./StreamTile.module.css";
import {
  canCaptureSound,
  canShareScreen,
  startScreenShare,
  stopScreenShare,
} from "./screen-share.ts";

import buttonStyles from "./ui/Button.module.css";

vi.mock("./camera.ts", () => ({
  canUseCamera: vi.fn(),
  findCameraSide: vi.fn(),
  flipCamera: vi.fn(),
  findCurrentCamera: vi.fn(),
  listCameras: vi.fn(),
  startCamera: vi.fn(),
  stopCamera: vi.fn(),
  switchCamera: vi.fn(),
}));
vi.mock("./quality.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./quality.ts")>()),
  changeQuality: vi.fn(async () => {}),
}));
vi.mock("./screen-share.ts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./screen-share.ts")>()),
  canCaptureSound: vi.fn(),
  canShareScreen: vi.fn(),
  startScreenShare: vi.fn(),
  stopScreenShare: vi.fn(),
}));

beforeEach(() => {
  // Missing in jsdom.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  vi.mocked(canUseCamera).mockReturnValue(true);
  vi.mocked(listCameras).mockResolvedValue([{ id: "a", name: "Integrada" }]);
  vi.mocked(findCameraSide).mockReturnValue(undefined);
  vi.mocked(startCamera).mockReset();
  vi.mocked(startCamera).mockResolvedValue("started");
  vi.mocked(stopCamera).mockReset();
  vi.mocked(switchCamera).mockResolvedValue("started");
  vi.mocked(canCaptureSound).mockReturnValue(true);
  vi.mocked(canShareScreen).mockReturnValue(true);
  vi.mocked(startScreenShare).mockReset();
  vi.mocked(startScreenShare).mockResolvedValue("started");
  vi.mocked(stopScreenShare).mockReset();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

/** jsdom does not open the menus, but their options are there. */
const menuOf = (title: string) =>
  screen.getByLabelText(title, { selector: '[role="radiogroup"]' });
const chosenIn = (title: string) =>
  menuOf(title).querySelector<HTMLInputElement>("input:checked")?.labels?.[0]
    ?.textContent;
const pickIn = (title: string, option: string) =>
  fireEvent.click(within(menuOf(title)).getByLabelText(option));
const isRed = (button: HTMLElement | null) =>
  button?.classList.contains(buttonStyles.danger ?? "");

const people = () =>
  within(screen.getByRole("list", { name: "Participantes" }))
    .getAllByRole("listitem")
    .map((item) => item.textContent);

const HOUR = 3_600_000;

function setup(closesAt = Date.now() + HOUR) {
  const fake = createFakeRoom("Ana");
  const onLeave = vi.fn();
  render(
    <RoomView
      room={fake.room}
      code="abc"
      closesAt={closesAt}
      onLeave={onLeave}
    />,
  );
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
async function choose() {
  fireEvent.click(shareButton() as HTMLElement);
  await act(async () => {
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher o que mostrar" }),
    );
  });
}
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

  expect(isRed(shareButton())).toBe(false);
  await choose();
  expect(startScreenShare).toHaveBeenCalledExactlyOnceWith(room, "1080p60");

  act(() => {
    publish("me", Track.Source.ScreenShare);
    emit(RoomEvent.LocalTrackPublished);
  });
  expect(screenOf("Ana (você)")).not.toBeNull();
  expect(shareButton()?.textContent).toBe("Parar tela");
  expect(isRed(shareButton())).toBe(true);

  fireEvent.click(shareButton() as HTMLElement);
  expect(stopScreenShare).toHaveBeenCalledExactlyOnceWith(room);
});

it("asks the browser only once at a time", async () => {
  vi.mocked(startScreenShare).mockReturnValue(new Promise(() => {}));
  setup();

  await choose();
  fireEvent.click(shareButton() as HTMLElement);
  expect(screen.queryByRole("dialog")).toBeNull();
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

  await choose();
  expect(screen.queryByRole("alert")).toBeNull();

  await choose();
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

    await choose();
    expect(screen.getByRole("alert").textContent).toMatch(text);

    await choose();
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

it("explains the echo before sharing, and can be canceled", () => {
  setup();
  fireEvent.click(shareButton() as HTMLElement);

  const panel = screen.getByRole("dialog", { name: "Mostrar tela" });
  expect(panel.textContent).toMatch(/som do computador inteiro.*vozes/);
  expect(panel.textContent).toMatch(/escolha uma aba/);

  fireEvent.click(within(panel).getByRole("button", { name: "Cancelar" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(startScreenShare).not.toHaveBeenCalled();
});

it("says when the browser cannot capture sound", () => {
  vi.mocked(canCaptureSound).mockReturnValue(false);
  setup();
  fireEvent.click(shareButton() as HTMLElement);

  expect(screen.getByRole("dialog").textContent).toMatch(
    /Este navegador mostra a tela sem som/,
  );
});

function shareWithSound(
  { add, emit, publish }: ReturnType<typeof setup>,
  ...names: string[]
) {
  const tracks = names.map(() => createFakeTrack());
  act(() => {
    names.forEach((name, index) => {
      add(name, name, index + 2);
      publish(name, Track.Source.ScreenShare);
      publish(name, Track.Source.ScreenShareAudio, tracks[index]);
    });
    emit(RoomEvent.TrackSubscribed);
  });
  return tracks;
}

const soundOf = (nickname: string) =>
  screenOf(nickname)?.querySelector("audio") as HTMLAudioElement;

it("plays each screen with its own volume", () => {
  const [bia, caio] = shareWithSound(setup(), "Bia", "Caio");
  expect(bia?.attach).toHaveBeenCalledWith(soundOf("Bia"));
  expect(caio?.attach).toHaveBeenCalledWith(soundOf("Caio"));

  fireEvent.change(screen.getByLabelText("Volume de Bia"), {
    target: { value: "30" },
  });
  expect(soundOf("Bia").volume).toBeCloseTo(0.3);
  expect(soundOf("Caio").volume).toBe(1);

  fireEvent.click(screen.getByRole("button", { name: "Silenciar Bia" }));
  expect(soundOf("Bia").muted).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Ativar som de Bia" }));
  expect(soundOf("Bia").muted).toBe(false);
});

/** Who is heard, among the ones that share a screen with sound. */
const heard = (...nicknames: string[]) =>
  nicknames.filter((nickname) => !soundOf(nickname).muted);

it("plays only the sound of the stage", () => {
  shareWithSound(setup(), "Bia", "Caio", "Davi");
  expect(heard("Bia", "Caio", "Davi")).toEqual(["Bia"]);

  fireEvent.keyDown(document.body, { key: "2" });
  expect(heard("Bia", "Caio", "Davi")).toEqual(["Caio"]);
});

it("keeps the sound that the person turned on or off when the stage changes", () => {
  shareWithSound(setup(), "Bia", "Caio", "Davi");
  fireEvent.click(screen.getByRole("button", { name: "Silenciar Bia" }));
  fireEvent.click(screen.getByRole("button", { name: "Ativar som de Caio" }));
  expect(heard("Bia", "Caio", "Davi")).toEqual(["Caio"]);

  fireEvent.keyDown(document.body, { key: "3" });
  expect(heard("Bia", "Caio", "Davi")).toEqual(["Caio", "Davi"]);
  fireEvent.keyDown(document.body, { key: "1" });
  expect(heard("Bia", "Caio", "Davi")).toEqual(["Caio"]);
});

it("stays silent when LiveKit turns every sound on", () => {
  shareWithSound(setup(), "Bia", "Caio");

  // As it does when the person allows the sound, or comes back to the page on an iPhone.
  soundOf("Caio").muted = false;
  fireEvent.volumeChange(soundOf("Caio"));
  expect(heard("Bia", "Caio")).toEqual(["Bia"]);
});

it("stays silent when the sound arrives again", () => {
  const fake = setup();
  shareWithSound(fake, "Bia", "Caio");
  const again = createFakeTrack();
  again.attach.mockImplementation((element: HTMLMediaElement) => {
    element.muted = false;
    return element;
  });

  act(() => {
    fake.publish("Caio", Track.Source.ScreenShareAudio, again);
    fake.emit(RoomEvent.TrackSubscribed);
  });
  expect(again.attach).toHaveBeenCalled();
  expect(heard("Bia", "Caio")).toEqual(["Bia"]);
});

it("says that a screen has no sound", () => {
  const { add, emit, publish } = setup();
  act(() => {
    add("bia", "Bia");
    publish("bia", Track.Source.ScreenShare);
    emit(RoomEvent.TrackSubscribed);
  });

  expect(
    within(screenOf("Bia") as HTMLElement).getByText("Sem som"),
  ).toBeDefined();
  expect(screen.queryByLabelText("Volume de Bia")).toBeNull();
});

it("never plays the person's own sound back", () => {
  const { emit, publish } = setup();
  const sound = createFakeTrack();
  act(() => {
    publish("me", Track.Source.ScreenShare);
    publish("me", Track.Source.ScreenShareAudio, sound);
    emit(RoomEvent.LocalTrackPublished);
  });

  const mine = within(screenOf("Ana (você)") as HTMLElement);
  expect(mine.getByText("Com som")).toBeDefined();
  expect(sound.attach).not.toHaveBeenCalled();
});

it("offers to turn the sound on when the browser blocks it", () => {
  const room = setup();
  const button = () => screen.queryByRole("button", { name: "Ativar o som" });
  expect(button()).toBeNull();

  act(() => {
    room.allowSound(false);
    room.emit(RoomEvent.AudioPlaybackStatusChanged);
  });
  fireEvent.click(button() as HTMLElement);
  expect(room.startAudio).toHaveBeenCalledOnce();

  act(() => {
    room.allowSound(true);
    room.emit(RoomEvent.AudioPlaybackStatusChanged);
  });
  expect(button()).toBeNull();
});

it("remembers the quality, and changes it while sharing", async () => {
  const { emit, publish, room } = setup();
  const quality = () => screen.getByLabelText<HTMLSelectElement>("Qualidade");
  fireEvent.click(shareButton() as HTMLElement);
  expect(quality().value).toBe("1080p60");
  fireEvent.change(quality(), { target: { value: "1080p30" } });
  fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
  expect(changeQuality).not.toHaveBeenCalled();

  await choose();
  expect(startScreenShare).toHaveBeenCalledExactlyOnceWith(room, "1080p30");

  act(() => {
    publish("me", Track.Source.ScreenShare);
    emit(RoomEvent.LocalTrackPublished);
  });
  expect(chosenIn("Qualidade da sua tela")).toBe("1080p, 30 quadros");
  pickIn("Qualidade da sua tela", "720p, 30 quadros");
  expect(changeQuality).toHaveBeenCalledExactlyOnceWith(room, "720p30");

  cleanup();
  render(
    <RoomView
      room={room}
      code="abc"
      closesAt={Date.now() + HOUR}
      onLeave={() => {}}
    />,
  );
  expect(chosenIn("Qualidade da sua tela")).toBe("720p, 30 quadros");
});

const cameraOf = (nickname: string) =>
  screen.queryByRole("figure", { name: `Câmera de ${nickname}` });
const cameraButton = () =>
  screen.getByRole("button", { name: /^(Ligar|Desligar) câmera$/ });

it("shows the cameras of everyone, next to the screens", () => {
  const { add, emit, publish } = setup();
  act(() => {
    add("bia", "Bia");
    publish("bia", Track.Source.ScreenShare);
    publish("bia", Track.Source.Camera);
    publish("me", Track.Source.Camera);
    emit(RoomEvent.TrackSubscribed);
  });

  expect(screenOf("Bia")).not.toBeNull();
  expect(cameraOf("Bia")).not.toBeNull();
  expect(cameraOf("Bia")?.textContent).not.toMatch(/som/i);
  expect(cameraOf("Ana (você)")).not.toBeNull();
});

it("does not count cameras as screens", () => {
  const { add, emit, publish } = setup();
  act(() => {
    add("bia", "Bia");
    add("caio", "Caio");
    publish("bia", Track.Source.Camera);
    publish("caio", Track.Source.Camera);
    emit(RoomEvent.TrackSubscribed);
  });

  expect(shareButton()?.getAttribute("aria-disabled")).toBeNull();
});

it("hides a camera that stopped by itself, for example unplugged", () => {
  const { emit, publish } = setup();
  act(() => {
    publish("me", Track.Source.Camera, createFakeTrack(), true);
    emit(RoomEvent.TrackMuted);
  });

  expect(cameraOf("Ana (você)")).toBeNull();
  expect(cameraButton().textContent).toBe("Ligar câmera");
});

it("turns the camera on and off, starting always off", async () => {
  const { emit, publish, room } = setup();
  expect(cameraButton().textContent).toBe("Ligar câmera");
  expect(isRed(cameraButton())).toBe(false);
  expect(startCamera).not.toHaveBeenCalled();

  await act(async () => fireEvent.click(cameraButton()));
  expect(startCamera).toHaveBeenCalledExactlyOnceWith(room);

  await act(async () => {
    publish("me", Track.Source.Camera);
    emit(RoomEvent.LocalTrackPublished);
  });
  expect(cameraButton().textContent).toBe("Desligar câmera");
  expect(isRed(cameraButton())).toBe(true);
  // There is only one, so there is nothing to choose.
  expect(screen.queryByLabelText("Escolher câmera")).toBeNull();

  await act(async () => fireEvent.click(cameraButton()));
  expect(stopCamera).toHaveBeenCalledExactlyOnceWith(room);
});

it("lets the person choose among many cameras", async () => {
  vi.mocked(listCameras).mockResolvedValue([
    { id: "a", name: "Integrada" },
    { id: "b", name: "USB" },
  ]);
  const { emit, publish, room } = setup();
  vi.mocked(findCurrentCamera).mockResolvedValue("a");
  await act(async () => {
    publish("me", Track.Source.Camera);
    emit(RoomEvent.LocalTrackPublished);
  });

  await screen.findByRole("button", { name: "Escolher câmera" });
  expect(chosenIn("Câmera")).toBe("Integrada");
  await act(async () => {
    pickIn("Câmera", "USB");
  });
  expect(switchCamera).toHaveBeenCalledExactlyOnceWith(room, "b");
  expect(chosenIn("Câmera")).toBe("USB");
});

it.each([
  ["denied", /bloqueou a câmera.*Libere/],
  ["missing", /^Nenhuma câmera foi encontrada/],
  ["busy", /outro programa/],
  ["failed", /^Não foi possível ligar a câmera/],
] as const)("explains that the camera is %s", async (result, message) => {
  vi.mocked(startCamera).mockResolvedValueOnce(result);
  setup();

  await act(async () => fireEvent.click(cameraButton()));
  expect(screen.getByRole("alert").textContent).toMatch(message);

  await act(async () => fireEvent.click(cameraButton()));
  expect(screen.queryByRole("alert")).toBeNull();
});

it("does not offer the camera where the browser has none", () => {
  vi.mocked(canUseCamera).mockReturnValue(false);
  setup();

  expect(screen.queryByRole("button", { name: "Ligar câmera" })).toBeNull();
});

/** Bia shows her screen and camera, and Caio his camera. */
function setupStage() {
  const fake = setup();
  const { add, emit, publish } = fake;
  let shared: ReturnType<typeof publish> | undefined;
  let camera: ReturnType<typeof publish> | undefined;
  act(() => {
    add("bia", "Bia", 2);
    add("caio", "Caio", 3);
    shared = publish("bia", Track.Source.ScreenShare);
    camera = publish("bia", Track.Source.Camera);
    publish("caio", Track.Source.Camera);
    emit(RoomEvent.TrackSubscribed);
  });
  return { ...fake, shared, camera };
}

const onStage = () =>
  screen
    .getAllByRole("figure")
    .filter((figure) => figure.getAttribute("aria-current") === "true")
    .map((figure) => figure.getAttribute("aria-label"));
const pick = (name: string) =>
  screen.queryByRole("button", { name: `Pôr no palco: ${name}` });

it("puts one stream on the stage, and changes it by click", () => {
  setupStage();
  expect(onStage()).toEqual(["Tela de Bia"]);
  expect(pick("Tela de Bia")).toBeNull();
  const video = cameraOf("Caio")?.querySelector("video");

  fireEvent.click(pick("Câmera de Caio") as HTMLElement);

  expect(onStage()).toEqual(["Câmera de Caio"]);
  // The same element, so the video does not start again.
  expect(cameraOf("Caio")?.querySelector("video")).toBe(video);
  expect(pick("Tela de Bia")).not.toBeNull();
});

it("keeps the focus on a thumbnail that goes to the stage", () => {
  setupStage();
  pick("Câmera de Caio")?.focus();
  fireEvent.click(pick("Câmera de Caio") as HTMLElement);

  expect(document.activeElement).toBe(cameraOf("Caio"));
});

it("changes the stage with the number of each stream", () => {
  setupStage();
  expect(pick("Câmera de Bia")?.getAttribute("aria-keyshortcuts")).toBe("2");

  fireEvent.keyDown(document.body, { key: "3" });
  expect(onStage()).toEqual(["Câmera de Caio"]);
  fireEvent.keyDown(document.body, { key: "9" });
  expect(onStage()).toEqual(["Câmera de Caio"]);
  fireEvent.keyDown(document.body, { key: "1" });
  expect(onStage()).toEqual(["Tela de Bia"]);
});

it("leaves the keys to who is choosing something else", () => {
  setupStage();
  fireEvent.keyDown(document.body, { key: "2", ctrlKey: true });
  fireEvent.click(shareButton() as HTMLElement);
  fireEvent.keyDown(
    screen.getByLabelText("Qualidade", { selector: "select" }),
    { key: "2" },
  );
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "2" });

  expect(onStage()).toEqual(["Tela de Bia"]);
});

it("still changes the stage after the person adjusts a volume", () => {
  const fake = setup();
  shareWithSound(fake, "Bia", "Caio");
  fireEvent.keyDown(screen.getByLabelText("Volume de Bia"), { key: "2" });

  expect(onStage()).toEqual(["Tela de Caio"]);
});

it("asks for the small version of what is not on the stage", () => {
  const { shared, camera } = setupStage();
  expect(shared?.askedSize()).toBe("any");
  expect(camera?.askedSize()).toBe("small");

  fireEvent.keyDown(document.body, { key: "2" });
  expect(shared?.askedSize()).toBe("small");
  expect(camera?.askedSize()).toBe("any");
});

/** jsdom has no full screen. Returns how to take this one away. */
function fakeFullscreen() {
  let element: Element | null = null;
  const change = (next: Element | null) => {
    element = next;
    document.dispatchEvent(new Event("fullscreenchange"));
  };
  const members = {
    fullscreenEnabled: { configurable: true, value: true },
    fullscreenElement: { configurable: true, get: () => element },
    exitFullscreen: { configurable: true, value: async () => change(null) },
  };
  Object.defineProperties(document, members);
  HTMLElement.prototype.requestFullscreen = async function () {
    change(this);
  };
  return () => {
    for (const name of Object.keys(members)) {
      Reflect.deleteProperty(document, name);
    }
    Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
  };
}

it("fills the screen, and leaves by the button or a key", () => {
  onTestFinished(fakeFullscreen());
  setupStage();
  const button = (name: string) => screen.queryByRole("button", { name });

  fireEvent.click(button("Tela cheia") as HTMLElement);
  expect(document.fullscreenElement).not.toBeNull();
  fireEvent.click(button("Sair da tela cheia") as HTMLElement);
  expect(document.fullscreenElement).toBeNull();

  fireEvent.keyDown(document.body, { key: "f" });
  expect(button("Sair da tela cheia")).not.toBeNull();
  fireEvent.keyDown(document.body, { key: "F" });
  expect(button("Tela cheia")).not.toBeNull();
});

it("does not offer full screen where the browser has none", () => {
  setupStage();
  fireEvent.keyDown(document.body, { key: "f" });
  expect(screen.queryByRole("button", { name: /tela cheia/i })).toBeNull();
});

it("hides the controls of the stage while nobody points at the videos", () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  setupStage();
  const videos = screen.getByRole("region", { name: "Transmissões" });
  const hidden = () =>
    [...videos.querySelectorAll("figcaption")].map((caption) =>
      caption.classList.contains(tileStyles.hidden ?? ""),
    );
  expect(hidden()).toEqual([false, false, false]);

  act(() => vi.advanceTimersByTime(3000));
  expect(hidden()).toEqual([true, false, false]);
  fireEvent.pointerMove(document.body);
  expect(hidden()).toEqual([true, false, false]);

  fireEvent.pointerMove(videos);
  expect(hidden()).toEqual([false, false, false]);
  act(() => vi.advanceTimersByTime(3000));
  fireEvent.keyDown(document.body, { key: "x" });
  expect(hidden()).toEqual([false, false, false]);
});

it("shows the numbers of each video to who presses D", async () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  const { add, emit, publish } = setup();
  const track = createFakeTrack();
  track.getRTCStatsReport.mockResolvedValue(
    new Map<string, object>([
      ["c", { id: "c", type: "codec", mimeType: "video/VP9" }],
      [
        "r",
        {
          id: "r",
          type: "inbound-rtp",
          kind: "video",
          codecId: "c",
          frameWidth: 1920,
          frameHeight: 1080,
          framesPerSecond: 57,
          decoderImplementation: "FFmpeg",
        },
      ],
    ]),
  );
  act(() => {
    add("bia", "Bia");
    publish("bia", Track.Source.ScreenShare, track);
    emit(RoomEvent.TrackSubscribed);
  });
  const table = () => screen.queryByRole("table", { name: "Diagnóstico" });
  expect(table()).toBeNull();
  expect(track.getRTCStatsReport).not.toHaveBeenCalled();

  fireEvent.keyDown(document.body, { key: "d" });
  await act(async () => vi.advanceTimersByTime(1000));
  expect(table()?.textContent).toMatch(
    /Tela de Bia.*Recebendo.*VP9.*1920×1080.*57.*FFmpeg/,
  );

  fireEvent.keyDown(document.body, { key: "d" });
  expect(table()).toBeNull();
});

function useTouchScreen(touch: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: touch && query === "(pointer: coarse)",
  }));
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
}

it("keeps the list on a laptop, where the camera may also tell its side", async () => {
  useTouchScreen(false);
  vi.mocked(listCameras).mockResolvedValue([
    { id: "a", name: "Integrada" },
    { id: "b", name: "USB" },
  ]);
  vi.mocked(findCameraSide).mockReturnValue("front");
  const { emit, publish } = setup();
  await act(async () => {
    publish("me", Track.Source.Camera);
    emit(RoomEvent.LocalTrackPublished);
  });

  expect(screen.getByLabelText("Escolher câmera")).toBeDefined();
});

it("offers the other side of a phone, instead of the names of its cameras", async () => {
  useTouchScreen(true);
  vi.mocked(listCameras).mockResolvedValue([
    { id: "a", name: "camera2 1, facing front" },
    { id: "b", name: "camera2 0, facing back" },
    { id: "c", name: "camera2 2, facing back" },
  ]);
  vi.mocked(findCameraSide).mockReturnValue("front");
  vi.mocked(flipCamera).mockImplementation(async () => {
    vi.mocked(findCameraSide).mockReturnValue("back");
    return "started";
  });
  const { emit, publish, room } = setup();
  await act(async () => {
    publish("me", Track.Source.Camera);
    emit(RoomEvent.LocalTrackPublished);
  });

  expect(screen.queryByLabelText("Escolher câmera")).toBeNull();
  await act(async () =>
    fireEvent.click(
      screen.getByRole("button", { name: "Usar câmera traseira" }),
    ),
  );
  expect(flipCamera).toHaveBeenCalledExactlyOnceWith(room);
  expect(
    screen.getByRole("button", { name: "Usar câmera frontal" }),
  ).toBeDefined();
});

it("offers only to mute where the page cannot change a volume", () => {
  // As on an iPhone, where only its own buttons change it. The page still reads the volume
  // that it asked for, and Safari undoes it a moment later.
  const { matches } = Element.prototype;
  vi.spyOn(HTMLAudioElement.prototype, "matches").mockImplementation(function (
    this: Element,
    selector,
  ) {
    return selector === ":volume-locked" || matches.call(this, selector);
  });
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  shareWithSound(setup(), "Bia");

  expect(screen.queryByLabelText("Volume de Bia")).toBeNull();
  expect(screen.getByRole("button", { name: "Silenciar Bia" })).toBeDefined();
});

it("fills the screen of an iPhone with the video itself", () => {
  const enter = vi.fn();
  const prototype = HTMLVideoElement.prototype;
  Object.assign(prototype, { webkitEnterFullscreen: enter });
  onTestFinished(() => {
    Reflect.deleteProperty(prototype, "webkitEnterFullscreen");
  });
  setupStage();
  fireEvent.keyDown(document.body, { key: "2" });

  fireEvent.click(screen.getByRole("button", { name: "Tela cheia" }));
  expect(enter.mock.contexts).toEqual([
    cameraOf("Bia")?.querySelector("video"),
  ]);
});

it.each([
  [false, /^A câmera só funciona em um endereço seguro/],
  [true, /^Este navegador não permite usar a câmera/],
])("explains why there is no camera (secure: %s)", (secure, message) => {
  vi.mocked(canUseCamera).mockReturnValue(false);
  vi.stubGlobal("isSecureContext", secure);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  setup();

  expect(screen.queryByRole("button", { name: "Ligar câmera" })).toBeNull();
  expect(screen.getByText(message)).toBeDefined();
});

it("warns 10 minutes before the room closes", () => {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
  vi.setSystemTime(new Date(2026, 0, 1, 20, 0));
  const warning = () => screen.queryByText(/^Esta sala fecha às 21:00/);
  setup(new Date(2026, 0, 1, 21, 0).getTime());

  act(() => vi.advanceTimersByTime(50 * 60_000 - 1000));
  expect(warning()).toBeNull();
  act(() => vi.advanceTimersByTime(1000));
  expect(warning()).not.toBeNull();
});

it("warns at once who arrives near the end", () => {
  setup(Date.now() + 60_000);
  expect(screen.getByText(/^Esta sala fecha às/)).toBeDefined();
});

/** jsdom has no floating window. Returns how to take this one away. */
function fakeFloatingWindow() {
  let floating: Element | null = null;
  const change = (next: Element | null) => {
    const last = floating;
    floating = next;
    last?.dispatchEvent(new Event("leavepictureinpicture"));
    next?.dispatchEvent(new Event("enterpictureinpicture"));
  };
  const members = {
    pictureInPictureEnabled: { configurable: true, value: true },
    pictureInPictureElement: { configurable: true, get: () => floating },
    exitPictureInPicture: {
      configurable: true,
      value: async () => change(null),
    },
  };
  Object.defineProperties(document, members);
  const prototype = HTMLVideoElement.prototype;
  prototype.requestPictureInPicture = async function () {
    change(this);
    return {} as PictureInPictureWindow;
  };
  const play = vi.spyOn(prototype, "play").mockResolvedValue();
  onTestFinished(() => {
    play.mockRestore();
    for (const name of Object.keys(members)) {
      Reflect.deleteProperty(document, name);
    }
    Reflect.deleteProperty(prototype, "requestPictureInPicture");
  });
  return { play, close: () => act(() => change(null)) };
}

const floatingButton = (name = "Abrir picture-in-picture") =>
  screen.queryByRole("button", { name });
const videoOnStage = () =>
  document.querySelector('figure[aria-current="true"] video');

it("floats the stage, and brings it back by the button or a key", () => {
  fakeFloatingWindow();
  setupStage();

  fireEvent.click(floatingButton() as HTMLElement);
  expect(document.pictureInPictureElement).toBe(videoOnStage());
  fireEvent.click(floatingButton("Fechar picture-in-picture") as HTMLElement);
  expect(document.pictureInPictureElement).toBeNull();

  fireEvent.keyDown(document.body, { key: "p" });
  expect(document.pictureInPictureElement).toBe(videoOnStage());
  fireEvent.keyDown(document.body, { key: "P" });
  expect(document.pictureInPictureElement).toBeNull();
});

it("notices when the floating window is closed by itself, and goes on playing", () => {
  const { close, play } = fakeFloatingWindow();
  setupStage();
  fireEvent.click(floatingButton() as HTMLElement);

  close();
  expect(floatingButton()).not.toBeNull();
  // Some browsers pause the video when the person closes its window.
  expect(play).toHaveBeenCalledOnce();
});

it("keeps the best version of what floats, even out of the stage", () => {
  const { close } = fakeFloatingWindow();
  const { shared, camera } = setupStage();
  fireEvent.click(floatingButton() as HTMLElement);
  fireEvent.keyDown(document.body, { key: "2" });
  expect(shared?.askedSize()).toBe("any");

  // The button is about the stage, and there is only one floating window.
  fireEvent.click(floatingButton() as HTMLElement);
  expect(document.pictureInPictureElement).toBe(videoOnStage());
  expect(shared?.askedSize()).toBe("small");
  expect(camera?.askedSize()).toBe("any");

  close();
  expect(camera?.askedSize()).toBe("any");
});

it("does not offer a floating window where the browser has none", () => {
  setupStage();
  fireEvent.keyDown(document.body, { key: "p" });
  expect(floatingButton()).toBeNull();
});

it("closes the floating window when its stream ends", () => {
  fakeFloatingWindow();
  const { emit, shared } = setupStage();
  fireEvent.click(floatingButton() as HTMLElement);

  act(() => {
    shared?.();
    emit(RoomEvent.TrackUnpublished);
  });
  expect(document.pictureInPictureElement).toBeNull();
});

const received = (name: string) =>
  screen.queryByRole("button", { name: `Qualidade recebida: ${name}` });

it("limits the quality of one stream, until the person wants the best again", () => {
  const { shared, camera } = setupStage();
  expect(received("Tela de Bia")).not.toBeNull();
  expect(chosenIn("Qualidade")).toBe("Automática");

  pickIn("Qualidade", "Média");
  expect(shared?.askedSize()).toBe("medium");
  pickIn("Qualidade", "Baixa");
  expect(shared?.askedSize()).toBe("small");
  expect(camera?.askedSize()).toBe("small");

  pickIn("Qualidade", "Automática");
  expect(shared?.askedSize()).toBe("any");
});

it("remembers the limit of a stream that leaves the stage and comes back", () => {
  const { shared, camera } = setupStage();
  pickIn("Qualidade", "Média");

  fireEvent.keyDown(document.body, { key: "2" });
  expect(received("Tela de Bia")).toBeNull();
  expect(received("Câmera de Bia")).not.toBeNull();
  expect(chosenIn("Qualidade")).toBe("Automática");
  expect(shared?.askedSize()).toBe("small");
  expect(camera?.askedSize()).toBe("any");

  fireEvent.keyDown(document.body, { key: "1" });
  expect(received("Tela de Bia")).not.toBeNull();
  expect(chosenIn("Qualidade")).toBe("Média");
  expect(shared?.askedSize()).toBe("medium");
});

it("does not offer a limit for the person's own stream", () => {
  const { emit, publish } = setup();
  act(() => {
    publish("me", Track.Source.ScreenShare);
    emit(RoomEvent.LocalTrackPublished);
  });

  expect(onStage()).toEqual(["Tela de Ana (você)"]);
  expect(screen.queryByLabelText(/^Qualidade recebida/)).toBeNull();
});
