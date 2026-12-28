import { type FormEvent, useEffect, useRef, useState } from "react";
import { type CreateRoomResult, createRoom } from "./api.ts";
import styles from "./Door.module.css";
import { Door } from "./Door.tsx";
import { findNicknameProblem } from "./nickname.ts";
import { forget, recall, remember } from "./storage.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { TextField } from "./ui/TextField.tsx";

type Props = {
  onCreate: (code: string, nickname: string, roomPassword: string) => void;
};

export function Home({ onCreate }: Props) {
  const [savedPassword, setSavedPassword] = useState(() =>
    recall("groupPassword"),
  );
  const [savedNickname] = useState(() => recall("nickname") ?? "");
  const [busy, setBusy] = useState(false);
  const [nicknameError, setNicknameError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const nicknameField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const roomPasswordField = useRef<HTMLInputElement>(null);
  const present = useRef(false);

  useEffect(() => {
    present.current = true;
    return () => {
      present.current = false;
    };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const nickname = (nicknameField.current?.value ?? "").trim();
    const nicknameProblem = findNicknameProblem(nickname);
    const password = savedPassword ?? passwordField.current?.value ?? "";
    setProblem(undefined);
    setNicknameError(nicknameProblem);
    setPasswordError(password ? undefined : "Digite a senha do grupo.");
    if (nicknameProblem || !password) {
      (nicknameProblem ? nicknameField : passwordField).current?.focus();
      return;
    }

    setBusy(true);
    const roomPassword = (roomPasswordField.current?.value ?? "").trim();
    const result = await createRoom(password, roomPassword);
    setBusy(false);

    if (result.status === "created") {
      remember("groupPassword", password);
      remember("nickname", nickname);
      // The person may have left the page in the meantime.
      if (present.current) {
        onCreate(result.code, nickname, roomPassword);
      }
    } else if (result.status === "wrong_password") {
      forget("groupPassword");
      setSavedPassword(null);
      setPasswordError(
        savedPassword === null
          ? "Senha incorreta. Confira com o grupo e tente de novo."
          : "A senha do grupo mudou. Digite a nova.",
      );
      passwordField.current?.focus();
    } else {
      setProblem(explain(result));
    }
  }

  return (
    <Door
      title="ViewParty"
      text="Mostre sua tela e sua câmera para até cinco amigos. Quem recebe o link entra, sem conta."
      seats="random"
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        <TextField
          ref={nicknameField}
          label="Seu apelido"
          defaultValue={savedNickname}
          autoComplete="nickname"
          error={nicknameError}
        />
        {savedPassword === null && (
          <TextField
            ref={passwordField}
            label="Senha do grupo"
            type="password"
            autoComplete="current-password"
            error={passwordError}
          />
        )}
        <TextField
          ref={roomPasswordField}
          label="Senha da sala (opcional)"
          // Visible, because the person has to tell it to the others.
          autoComplete="off"
          maxLength={100}
        />
        <Button type="submit" variant="primary">
          {busy ? "Criando sala…" : "Criar sala"}
        </Button>
      </form>
      {problem && <Notice tone="error">{problem}</Notice>}
      {savedPassword === null && (
        <p className={styles.hint}>
          O navegador guarda a senha depois do primeiro acerto.
        </p>
      )}
    </Door>
  );
}

function explain(
  result: Extract<
    CreateRoomResult,
    { status: "too_many_attempts" | "unavailable" }
  >,
): string {
  if (result.status === "unavailable") {
    return "Não foi possível criar a sala agora. Tente de novo em instantes.";
  }
  const minutes =
    result.minutes === 1 ? "1 minuto" : `${result.minutes} minutos`;
  return `Muitas tentativas com senha errada. Tente de novo em ${minutes}.`;
}
