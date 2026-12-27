import type { Room } from "livekit-client";
import { useState } from "react";
import {
  canShareScreen,
  type ShareResult,
  startScreenShare,
  stopScreenShare,
} from "./screen-share.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";

const PROBLEMS: Partial<Record<ShareResult, string>> = {
  denied:
    "O navegador ou o sistema bloqueou a captura de tela. Libere a permissão deste site no cadeado ao lado do endereço. No Mac, libere também o navegador em Ajustes do Sistema, Privacidade e Segurança, Gravação de Tela.",
  failed: "Não foi possível mostrar a tela. Tente de novo ou escolha outra.",
};

type Props = { room: Room; sharing: boolean; full: boolean };

export function ShareControls({ room, sharing, full }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [result, setResult] = useState<ShareResult>();

  if (!canShareScreen()) {
    return (
      <p>Este navegador não permite mostrar a tela, mas você pode assistir.</p>
    );
  }

  async function start() {
    if (choosing) return;
    setResult(undefined);
    setChoosing(true);
    setResult(await startScreenShare(room));
    setChoosing(false);
  }

  if (sharing) {
    return <Button onClick={() => stopScreenShare(room)}>Parar tela</Button>;
  }

  const problem = result && PROBLEMS[result];
  return (
    <>
      {problem && <Notice tone="error">{problem}</Notice>}
      <Button
        variant="primary"
        onClick={start}
        blockedReason={
          full ? "Já há duas telas no ar. Espere uma terminar." : undefined
        }
      >
        Mostrar tela
      </Button>
    </>
  );
}
