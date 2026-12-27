import { useState } from "react";
import styles from "./Invite.module.css";
import { roomPath } from "./route.ts";
import { Button } from "./ui/Button.tsx";

export function Invite({ code }: { code: string }) {
  const [message, setMessage] = useState("");
  const link = location.origin + roomPath(code);

  async function copy() {
    try {
      // Missing outside HTTPS and localhost, which also ends in the catch.
      await navigator.clipboard.writeText(link);
      setMessage("Link copiado.");
    } catch {
      setMessage("O navegador não deixou copiar. Selecione o link.");
    }
  }

  return (
    <div className={styles.invite}>
      <p className={styles.link}>{link}</p>
      <Button onClick={copy}>Copiar link</Button>
      <p role="status" className={styles.message}>
        {message}
      </p>
    </div>
  );
}
