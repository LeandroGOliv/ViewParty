// Technical page that shows the basic components, for the end-to-end tests and for
// looking at them. Vite serves it in development and leaves it out of the build.
import { useState } from "react";
import { createRoot } from "react-dom/client";
import "./ui/base.css";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { TextField } from "./ui/TextField.tsx";

function Components() {
  const [presses, setPresses] = useState(0);
  const press = () => setPresses((count) => count + 1);

  return (
    <main
      style={{
        display: "grid",
        gap: "var(--space-4)",
        maxWidth: "30rem",
        margin: "0 auto",
        padding: "var(--space-6)",
      }}
    >
      <h1>ViewParty</h1>
      <TextField label="Seu apelido" defaultValue="Bia" />
      <TextField
        label="Senha do grupo"
        type="password"
        error="Senha incorreta. Confira com o grupo e tente de novo."
      />
      <Button variant="primary">Criar sala</Button>
      <Button onClick={press}>Copiar link</Button>
      <Button onClick={press} blockedReason="Já há duas telas no ar.">
        Mostrar tela
      </Button>
      <Notice>Reconectando…</Notice>
      <Notice tone="error">Esta sala não existe mais.</Notice>
      <p>
        Cliques: <span data-testid="presses">{presses}</span>
      </p>
    </main>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(<Components />);
