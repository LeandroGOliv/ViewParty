import type { Room } from "livekit-client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { checkRoom } from "./api.ts";
import styles from "./Door.module.css";
import { Door } from "./Door.tsx";
import { Invite } from "./Invite.tsx";
import { findNicknameProblem } from "./nickname.ts";
import { navigate } from "./route.ts";
import { enterRoom } from "./session.ts";
import { recall, remember } from "./storage.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { TextField } from "./ui/TextField.tsx";

type View =
  | { name: "entrance"; refusal?: "invalid_nickname" | "unavailable" }
  | { name: "entering" | "full" | "gone" }
  | { name: "room" };

/** What this page holds, and has to let go when it closes. */
type Visit = { open: boolean; room?: Room };

type Props = {
  code: string;
  /** Of who has just created the room, and so enters without being asked. */
  nickname?: string | undefined;
};

export function RoomPage({ code, nickname }: Props) {
  const [view, setView] = useState<View>(() =>
    nickname === undefined ? { name: "entrance" } : { name: "entering" },
  );
  const [busy, setBusy] = useState(false);
  const visit = useRef<Visit>({ open: false });

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per page.
  useEffect(() => {
    const current: Visit = { open: true };
    visit.current = current;
    if (nickname !== undefined) enter(nickname);
    return () => {
      current.open = false;
      current.room?.disconnect();
    };
  }, [code]);

  async function enter(nickname: string) {
    const current = visit.current;
    setBusy(true);
    const result = await enterRoom(code, nickname);
    if (!current.open) {
      // The person left the page while it was connecting.
      if (result.status === "entered") result.room.disconnect();
      return;
    }
    setBusy(false);
    if (result.status === "entered") {
      current.room = result.room;
      remember("nickname", nickname);
      setView({ name: "room" });
    } else if (result.status === "full" || result.status === "gone") {
      setView({ name: result.status });
    } else {
      setView({ name: "entrance", refusal: result.status });
    }
  }

  if (view.name === "entering") {
    return (
      <Door
        key="entering"
        title="Entrando na sala…"
        text="Só um instante."
        seats={0}
      />
    );
  }

  if (view.name === "room") {
    return (
      <Door
        key="room"
        title="Você está na sala"
        text="Mande o link para os amigos. A sala some 30 minutos depois de ficar vazia."
        seats={1}
        focusTitle
      >
        <Invite code={code} />
      </Door>
    );
  }

  if (view.name === "gone") {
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
  }

  if (view.name === "full") {
    return (
      <Door
        key="full"
        title="Sala cheia"
        text="Todos os lugares estão ocupados. Quando alguém sair, você pode entrar."
        seats={6}
        focusTitle
      >
        <Button variant="primary" onClick={() => setView({ name: "entrance" })}>
          Tentar de novo
        </Button>
        <Button onClick={() => navigate("/")}>Criar outra sala</Button>
      </Door>
    );
  }

  return (
    <Entrance
      code={code}
      busy={busy}
      refusal={view.name === "entrance" ? view.refusal : undefined}
      onEnter={enter}
      onRefuse={(name) => setView({ name })}
    />
  );
}

type EntranceProps = {
  code: string;
  busy: boolean;
  refusal: "invalid_nickname" | "unavailable" | undefined;
  onEnter: (nickname: string) => void;
  onRefuse: (view: "full" | "gone") => void;
};

function Entrance({ code, busy, refusal, onEnter, onRefuse }: EntranceProps) {
  const [seats, setSeats] = useState(0);
  const [problem, setProblem] = useState<string>();
  const [savedNickname] = useState(() => recall("nickname") ?? "");
  const field = useRef<HTMLInputElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: checks once per visit.
  useEffect(() => {
    let active = true;
    checkRoom(code).then((room) => {
      if (!active) return;
      if (room.status === "gone") onRefuse("gone");
      if (room.status === "open") {
        setSeats(room.participants);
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

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const nickname = (field.current?.value ?? "").trim();
    const found = findNicknameProblem(nickname);
    setProblem(found);
    if (found) field.current?.focus();
    else onEnter(nickname);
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
        <Button type="submit" variant="primary">
          {busy ? "Entrando…" : "Entrar"}
        </Button>
      </form>
      {refusal === "unavailable" && !busy && (
        <Notice tone="error">
          Não foi possível entrar na sala. Confira sua conexão e tente de novo.
        </Notice>
      )}
    </Door>
  );
}
