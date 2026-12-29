import { useState } from "react";
import styles from "./Invite.module.css";
import { roomPath } from "./route.ts";
import { Button } from "./ui/Button.tsx";
import { IconButton } from "./ui/IconButton.tsx";

type Props = {
  code: string;
  /** Only the button, for places where the link itself does not fit. */
  compact?: boolean;
};

export function Invite({ code, compact }: Props) {
  const [message, setMessage] = useState("");
  const link = location.origin + roomPath(code);

  async function copy() {
    try {
      // Missing outside HTTPS and localhost, which also ends in the catch.
      await navigator.clipboard.writeText(link);
      setMessage("Link copiado.");
    } catch {
      setMessage(
        compact
          ? "O navegador não deixou copiar. Use o endereço desta página."
          : "O navegador não deixou copiar. Selecione o link.",
      );
    }
  }

  return (
    <div className={`${styles.invite} ${compact ? styles.compact : ""}`}>
      {!compact && <p className={styles.link}>{link}</p>}
      {compact ? (
        <IconButton
          icon="link"
          label="Copiar link"
          tipAt="below"
          onClick={copy}
        />
      ) : (
        <Button onClick={copy}>Copiar link</Button>
      )}
      <p role="status" className={styles.message}>
        {message}
      </p>
    </div>
  );
}
