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

type View = "entrance" | "full" | "gone";

export function RoomPage({ code }: { code: string }) {
  const [view, setView] = useState<View>("entrance");
  const [room, setRoom] = useState<Room>();
  const connection = useRef<Room>(undefined);
  const present = useRef(false);

  useEffect(() => {
    present.current = true;
    return () => {
      present.current = false;
      connection.current?.disconnect();
    };
  }, []);

  function keep(entered: Room) {
    // The person may have left the page while it was connecting.
    if (!present.current) {
      entered.disconnect();
      return;
    }
    connection.current = entered;
    setRoom(entered);
  }

  if (room) {
    return (
      <Door
        key="room"
        title="Você está na sala"
        text="Mande o link para os amigos."
        seats={1}
        focusTitle
      >
        <Invite code={code} />
      </Door>
    );
  }

  if (view === "gone") {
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

  if (view === "full") {
    return (
      <Door
        key="full"
        title="Sala cheia"
        text="Todos os lugares estão ocupados. Quando alguém sair, você pode entrar."
        seats={6}
        focusTitle
      >
        <Button variant="primary" onClick={() => setView("entrance")}>
          Tentar de novo
        </Button>
        <Button onClick={() => navigate("/")}>Criar outra sala</Button>
      </Door>
    );
  }

  return <Entrance code={code} onEnter={keep} onRefuse={setView} />;
}

type EntranceProps = {
  code: string;
  onEnter: (room: Room) => void;
  onRefuse: (view: "full" | "gone") => void;
};

function Entrance({ code, onEnter, onRefuse }: EntranceProps) {
  const [seats, setSeats] = useState(0);
  const [busy, setBusy] = useState(false);
  const [nicknameError, setNicknameError] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [savedNickname] = useState(() => recall("nickname") ?? "");
  const field = useRef<HTMLInputElement>(null);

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
  }, [code, onRefuse]);

  function refuseNickname(problem: string) {
    setNicknameError(problem);
    field.current?.focus();
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const nickname = (field.current?.value ?? "").trim();
    const problem = findNicknameProblem(nickname);
    setFailed(false);
    setNicknameError(undefined);
    if (problem) {
      refuseNickname(problem);
      return;
    }

    setBusy(true);
    const result = await enterRoom(code, nickname);
    setBusy(false);

    switch (result.status) {
      case "entered":
        remember("nickname", nickname);
        onEnter(result.room);
        break;
      case "full":
      case "gone":
        onRefuse(result.status);
        break;
      case "invalid_nickname":
        refuseNickname("Este apelido não pode ser usado. Tente outro.");
        break;
      case "unavailable":
        setFailed(true);
    }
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
      {failed && (
        <Notice tone="error">
          Não foi possível entrar na sala. Confira sua conexão e tente de novo.
        </Notice>
      )}
    </Door>
  );
}
