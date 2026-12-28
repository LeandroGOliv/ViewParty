import { DisconnectReason, type Room, RoomEvent } from "livekit-client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { checkRoom } from "./api.ts";
import styles from "./Door.module.css";
import { Door } from "./Door.tsx";
import { findNicknameProblem } from "./nickname.ts";
import { RoomView } from "./RoomView.tsx";
import { navigate } from "./route.ts";
import {
  createSeat,
  forgetSeat,
  holdSeat,
  recallSeat,
  rememberSeat,
} from "./seat.ts";
import { type EnterResult, enterRoom } from "./session.ts";
import { recall, remember } from "./storage.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { TextField } from "./ui/TextField.tsx";

/** After this, a page that is closing is already gone. */
const WAKE_MS = 1000;

/** The clocks and the times of LiveKit are not exact. */
const CLOSING_MARGIN_MS = 5000;

type RefusedStatus = Exclude<EnterResult["status"], "entered">;
const PASSWORD_REFUSALS = [
  "password_required",
  "wrong_password",
  "too_many_attempts",
];

type EntranceRefusal = Exclude<RefusedStatus, "full" | "gone">;

type View =
  | { name: "entrance"; refusal?: EntranceRefusal }
  | { name: "entering" | "returning" | "full" | "gone" | "ended" | "left" }
  | {
      name: "lost";
      stillFailing: boolean;
      /** The browser stopped the page, as when a phone is locked. */
      asleep: boolean;
    }
  | { name: "room"; room: Room; closesAt: number };

/** What this page holds, and has to let go when it closes. */
type Visit = {
  open: boolean;
  nickname: string;
  /** Of the room. Empty when it has none. */
  password: string;
  seat?: { secret: string; release: () => void } | undefined;
  room?: Room | undefined;
};

type Props = {
  code: string;
  /** Of who has just created the room, and so enters without being asked. */
  nickname?: string | undefined;
  password?: string | undefined;
};

export function RoomPage({ code, nickname, password = "" }: Props) {
  const [view, setView] = useState<View>(() => {
    if (recallSeat(code)) return { name: "returning" };
    return { name: nickname === undefined ? "entrance" : "entering" };
  });
  const [busy, setBusy] = useState(false);
  const visit = useRef<Visit>({ open: false, nickname: "", password: "" });

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per page.
  useEffect(() => {
    const current: Visit = { open: true, nickname: "", password: "" };
    visit.current = current;
    const saved = recallSeat(code);
    if (saved) comeBack(saved);
    else if (nickname !== undefined) enter(nickname, password);
    return () => {
      current.open = false;
      endVisit(current);
    };
  }, [code]);

  async function comeBack(saved: {
    seat: string;
    nickname: string;
    password?: string | undefined;
  }) {
    const current = visit.current;
    const release = await holdSeat(saved.seat);
    if (!current.open) {
      release?.();
    } else if (release) {
      current.seat = { secret: saved.seat, release };
      await enter(saved.nickname, saved.password);
    } else {
      // This tab is a copy of another one, which is still in the room.
      forgetSeat();
      setView({ name: "entrance" });
    }
  }

  async function enter(nickname: string, password = "") {
    const current = visit.current;
    setBusy(true);
    if (!current.seat) {
      const secret = createSeat();
      const release = (await holdSeat(secret)) ?? (() => {});
      if (!current.open) {
        release();
        return;
      }
      current.seat = { secret, release };
    }
    const seat = current.seat.secret;
    const result = await enterRoom(code, nickname, seat, password);
    if (!current.open) {
      // The person left the page while it was connecting.
      if (result.status === "entered") result.room.disconnect();
      return;
    }
    setBusy(false);
    if (result.status !== "entered") {
      refuse(result.status);
      return;
    }

    const { room, closesAt } = result;
    current.room = room;
    current.nickname = nickname;
    current.password = password;
    room.on(RoomEvent.Disconnected, (reason) => {
      // Leaving on purpose clears the room first.
      if (current.room !== room) return;
      current.room = undefined;
      setView(
        reason === DisconnectReason.ROOM_DELETED
          ? {
              name:
                Date.now() >= closesAt - CLOSING_MARGIN_MS ? "ended" : "gone",
            }
          : {
              name: "lost",
              stillFailing: false,
              asleep: reason === DisconnectReason.CLIENT_INITIATED,
            },
      );
    });
    remember("nickname", nickname);
    rememberSeat({ code, seat, nickname, password });
    setView({ name: "room", room, closesAt });
  }

  function refuse(status: RefusedStatus) {
    if (status === "full" || status === "gone") {
      setView({ name: status });
    } else {
      setView((view) =>
        view.name === "lost"
          ? { name: "lost", stillFailing: true, asleep: false }
          : { name: "entrance", refusal: status },
      );
    }
  }

  function leave() {
    endVisit(visit.current);
    forgetSeat();
    setView({ name: "left" });
  }

  const enterAgain = () => {
    if (!busy) enter(visit.current.nickname, visit.current.password);
  };
  const isLost = view.name === "lost";
  const asleep = isLost && view.asleep;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only while it is lost.
  useEffect(() => {
    if (!isLost) return;
    const wake = () => {
      if (document.visibilityState === "visible") enterAgain();
    };
    // LiveKit also leaves when the page closes, and then it must not come back.
    const timer = asleep ? setTimeout(wake, WAKE_MS) : undefined;
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [isLost, asleep, busy]);

  const createAnother = (
    <Button onClick={() => navigate("/")}>Criar outra sala</Button>
  );

  switch (view.name) {
    case "room":
      return (
        <RoomView
          room={view.room}
          code={code}
          locked={visit.current.password !== ""}
          closesAt={view.closesAt}
          onLeave={leave}
        />
      );
    case "entrance":
      return (
        <Entrance
          code={code}
          busy={busy}
          refusal={view.refusal}
          onEnter={enter}
          onRefuse={(name) => setView({ name })}
        />
      );
    case "entering":
      return (
        <Door
          key="entering"
          title="Entrando na sala…"
          text="Só um instante."
          seats={0}
        />
      );
    case "returning":
      return (
        <Door
          key="returning"
          title="Voltando para a sala…"
          text="Só um instante."
          seats={0}
        />
      );
    case "gone":
      return (
        <Door
          key="gone"
          title="Esta sala não existe mais"
          text="As salas somem 30 minutos depois de ficarem vazias. Crie outra e mande o novo link."
          seats={0}
          focusTitle
        >
          <Button variant="primary" onClick={() => navigate("/")}>
            Criar outra sala
          </Button>
        </Door>
      );
    case "ended":
      return (
        <Door
          key="ended"
          title="O tempo desta sala acabou"
          text="Cada sala tem uma duração máxima. Para continuar, crie outra e mande o novo link."
          seats={0}
          focusTitle
        >
          <Button variant="primary" onClick={() => navigate("/")}>
            Criar outra sala
          </Button>
        </Door>
      );
    case "full":
      return (
        <Door
          key="full"
          title="Sala cheia"
          text="Todos os lugares estão ocupados. Quando alguém sair, você pode entrar."
          seats={6}
          focusTitle
        >
          <Button
            variant="primary"
            onClick={() => setView({ name: "entrance" })}
          >
            Tentar de novo
          </Button>
          {createAnother}
        </Door>
      );
    case "left":
      return (
        <Door
          key="left"
          title="Você saiu da sala"
          text="O link continua valendo enquanto a sala existir."
          seats={0}
          focusTitle
        >
          <Button variant="primary" onClick={enterAgain}>
            {busy ? "Entrando…" : "Entrar de novo"}
          </Button>
          {createAnother}
        </Door>
      );
    case "lost":
      return (
        <Door
          key="lost"
          title="A conexão caiu"
          text="Não foi possível voltar à sala sozinho. Confira sua internet."
          seats={0}
          focusTitle
        >
          {view.stillFailing && !busy && (
            <Notice tone="error">
              Ainda não deu certo. Espere um pouco e tente de novo.
            </Notice>
          )}
          <Button variant="primary" onClick={enterAgain}>
            {busy ? "Entrando…" : "Tentar de novo"}
          </Button>
          {createAnother}
        </Door>
      );
  }
}

function endVisit(visit: Visit) {
  const { room, seat } = visit;
  visit.room = undefined;
  visit.seat = undefined;
  room?.disconnect();
  seat?.release();
}

const MISSING_PASSWORD = "Digite a senha da sala.";

function explainPassword(
  refusal: EntranceRefusal | undefined,
): string | undefined {
  switch (refusal) {
    case "password_required":
      return MISSING_PASSWORD;
    case "wrong_password":
      return "Senha incorreta. Confira com quem mandou o link.";
    case "too_many_attempts":
      return "Muitas tentativas com senha errada. Espere 15 minutos e tente de novo.";
    default:
      return undefined;
  }
}

type EntranceProps = {
  code: string;
  busy: boolean;
  refusal: EntranceRefusal | undefined;
  onEnter: (nickname: string, password: string) => void;
  onRefuse: (view: "full" | "gone") => void;
};

function Entrance({ code, busy, refusal, onEnter, onRefuse }: EntranceProps) {
  const [seats, setSeats] = useState(0);
  const [locked, setLocked] = useState(false);
  const [problem, setProblem] = useState<string>();
  const [passwordProblem, setPasswordProblem] = useState<string>();
  const [savedNickname] = useState(() => recall("nickname") ?? "");
  const field = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const asksPassword = locked || PASSWORD_REFUSALS.includes(refusal ?? "");

  // biome-ignore lint/correctness/useExhaustiveDependencies: checks once per visit.
  useEffect(() => {
    let active = true;
    checkRoom(code).then((room) => {
      if (!active) return;
      if (room.status === "gone") onRefuse("gone");
      if (room.status === "open") {
        setSeats(room.participants);
        setLocked(room.locked);
        if (room.full) onRefuse("full");
      }
    });
    return () => {
      active = false;
    };
  }, [code]);

  const nicknameError =
    problem ??
    (refusal === "invalid_nickname" && !busy
      ? "Este apelido não pode ser usado. Tente outro."
      : undefined);
  useEffect(() => {
    if (nicknameError) field.current?.focus();
  }, [nicknameError]);

  const passwordError =
    passwordProblem ?? (busy ? undefined : explainPassword(refusal));
  useEffect(() => {
    if (passwordError) passwordField.current?.focus();
  }, [passwordError]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const nickname = (field.current?.value ?? "").trim();
    const found = findNicknameProblem(nickname);
    const password = (passwordField.current?.value ?? "").trim();
    const isMissing = asksPassword && !password;
    setProblem(found);
    setPasswordProblem(isMissing ? MISSING_PASSWORD : undefined);
    if (found) field.current?.focus();
    else if (isMissing) passwordField.current?.focus();
    else onEnter(nickname, password);
  }

  return (
    <Door
      title="Entrar na sala"
      text="Você entra só assistindo. A câmera e a tela ficam desligadas até você ligar."
      seats={seats}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <TextField
          ref={field}
          label="Seu apelido"
          defaultValue={savedNickname}
          autoComplete="nickname"
          error={nicknameError}
        />
        {asksPassword && (
          <TextField
            ref={passwordField}
            label="Senha da sala"
            type="password"
            autoComplete="off"
            error={passwordError}
          />
        )}
        <Button type="submit" variant="primary">
          {busy ? "Entrando…" : "Entrar"}
        </Button>
      </form>
      {refusal === "unsupported" && !busy && (
        <Notice tone="error">
          Este navegador não consegue abrir a sala. Atualize-o ou use uma versão
          recente do Chrome, do Edge, do Firefox ou do Safari.
        </Notice>
      )}
      {refusal === "unavailable" && !busy && (
        <Notice tone="error">
          Não foi possível entrar na sala. Confira sua conexão e tente de novo.
        </Notice>
      )}
    </Door>
  );
}
