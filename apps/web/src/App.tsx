import { useEffect, useState } from "react";
import { isServerAvailable } from "./api.ts";

const MESSAGES = {
  checking: "Verificando o servidor…",
  available: "Servidor disponível",
  unavailable: "Servidor indisponível",
};

export function App() {
  const [state, setState] = useState<keyof typeof MESSAGES>("checking");

  useEffect(() => {
    let active = true;
    isServerAvailable().then((available) => {
      if (active) setState(available ? "available" : "unavailable");
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <main>
      <h1>ViewParty</h1>
      <p role="status">{MESSAGES[state]}</p>
    </main>
  );
}
