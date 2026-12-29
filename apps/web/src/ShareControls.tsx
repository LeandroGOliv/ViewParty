import type { Room } from "livekit-client";
import { useState } from "react";
import { QualityMenu } from "./QualitySelect.tsx";
import {
  changeQuality,
  type Quality,
  recallQuality,
  rememberQuality,
} from "./quality.ts";
import { SharePanel } from "./SharePanel.tsx";
import {
  canShareScreen,
  type ShareResult,
  startScreenShare,
  stopScreenShare,
} from "./screen-share.ts";
import { IconButton } from "./ui/IconButton.tsx";
import { Notice } from "./ui/Notice.tsx";

const PROBLEMS: Partial<Record<ShareResult, string>> = {
  denied:
    "O navegador ou o sistema bloqueou a captura de tela. Libere a permissão deste site no cadeado ao lado do endereço. No Mac, libere também o navegador em Ajustes do Sistema, Privacidade e Segurança, Gravação de Tela.",
  failed: "Não foi possível mostrar a tela. Tente de novo ou escolha outra.",
};

type Props = { room: Room; sharing: boolean; full: boolean };

export function ShareControls({ room, sharing, full }: Props) {
  const [quality, setQuality] = useState(recallQuality);
  const [open, setOpen] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [result, setResult] = useState<ShareResult>();

  if (!canShareScreen()) {
    return (
      <p>Este navegador não permite mostrar a tela, mas você pode assistir.</p>
    );
  }

  async function start() {
    setOpen(false);
    setChoosing(true);
    setResult(await startScreenShare(room, quality));
    setChoosing(false);
  }

  function choose(chosen: Quality) {
    setQuality(chosen);
    rememberQuality(chosen);
  }

  if (sharing) {
    return (
      <>
        <QualityMenu
          value={quality}
          onChange={(chosen) => {
            choose(chosen);
            changeQuality(room, chosen).catch(console.error);
          }}
        />
        <IconButton
          icon="stopScreen"
          label="Parar tela"
          variant="danger"
          onClick={() => stopScreenShare(room)}
        />
      </>
    );
  }

  const blockedReason = full
    ? "Já há duas telas no ar. Espere uma terminar."
    : undefined;
  const problem = result && PROBLEMS[result];
  return (
    <>
      {problem && <Notice tone="error">{problem}</Notice>}
      <IconButton
        icon="screen"
        label="Mostrar tela"
        variant="primary"
        onClick={() => {
          if (choosing) return;
          setResult(undefined);
          setOpen(true);
        }}
        blockedReason={blockedReason}
      />
      {open && (
        <SharePanel
          blockedReason={blockedReason}
          quality={quality}
          onQuality={choose}
          onChoose={start}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
