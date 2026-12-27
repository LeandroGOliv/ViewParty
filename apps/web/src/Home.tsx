import { type FormEvent, useRef, useState } from "react";
import { type CreateRoomResult, createRoom } from "./api.ts";
import styles from "./Door.module.css";
import { Door } from "./Door.tsx";
import { Invite } from "./Invite.tsx";
import { navigate, roomPath } from "./route.ts";
import { forget, recall, remember } from "./storage.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { TextField } from "./ui/TextField.tsx";

export function Home() {
  const [savedPassword, setSavedPassword] = useState(() =>
    recall("groupPassword"),
  );
  const [code, setCode] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string>();
  const [problem, setProblem] = useState<string>();
  const field = useRef<HTMLInputElement>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;

    const password = savedPassword ?? field.current?.value ?? "";
    setProblem(undefined);
    setPasswordError(undefined);
    if (!password) {
      setPasswordError("Digite a senha do grupo.");
      field.current?.focus();
      return;
    }

    setBusy(true);
    const result = await createRoom(password);
    setBusy(false);

    if (result.status === "created") {
      remember("groupPassword", password);
      setCode(result.code);
    } else if (result.status === "wrong_password") {
      forget("groupPassword");
      setSavedPassword(null);
      setPasswordError(
        savedPassword === null
          ? "Senha incorreta. Confira com o grupo e tente de novo."
          : "A senha do grupo mudou. Digite a nova.",
      );
      field.current?.focus();
    } else {
      setProblem(explain(result));
    }
  }

  if (code) {
    return (
      <Door
        key="created"
        title="Sala criada"
        text="Mande o link para os amigos. A sala some 30 minutos depois de ficar vazia."
        seats={1}
        focusTitle
      >
        <Invite code={code} />
        <Button variant="primary" onClick={() => navigate(roomPath(code))}>
          Entrar na sala
        </Button>
      </Door>
    );
  }

  return (
    <Door
      title="ViewParty"
      text="Mostre sua tela e sua câmera para até cinco amigos. Quem recebe o link entra, sem conta."
      seats={3}
    >
      <form className={styles.form} onSubmit={submit} noValidate>
        {savedPassword === null && (
          <TextField
            ref={field}
            label="Senha do grupo"
            type="password"
            autoComplete="current-password"
            error={passwordError}
          />
        )}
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
