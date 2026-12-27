import { useEffect, useId, useRef } from "react";
import { QualitySelect } from "./QualitySelect.tsx";
import { QUALITIES, type Quality } from "./quality.ts";
import styles from "./SharePanel.module.css";
import { canCaptureSound } from "./screen-share.ts";
import { Button } from "./ui/Button.tsx";

type Props = {
  blockedReason: string | undefined;
  quality: Quality;
  onQuality: (quality: Quality) => void;
  onChoose: () => void;
  onClose: () => void;
};

/** What a person should know before the browser asks what to show. */
export function SharePanel({
  blockedReason,
  quality,
  onQuality,
  onChoose,
  onClose,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    // Strict Mode runs effects twice, and opening an open dialog throws.
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.panel}
      aria-labelledby={titleId}
      onClose={onClose}
    >
      <h2 id={titleId}>Mostrar tela</h2>
      {canCaptureSound() ? (
        <p>
          <b>Vai mostrar algo com som?</b> Prefira uma aba: na próxima janela,
          escolha uma aba e ligue o compartilhamento de áudio. O som do
          computador inteiro leva junto as vozes da sua chamada, e os amigos
          acabam se ouvindo de volta.
        </p>
      ) : (
        <p>
          Este navegador mostra a tela sem som. Para levar o som, use o Chrome
          ou o Edge no computador.
        </p>
      )}
      <div className={styles.quality}>
        <QualitySelect value={quality} onChange={onQuality} />
        <p className={styles.hint}>
          Precisa de {QUALITIES[quality].maxBitrate / 1_000_000} Mbps de envio
          na sua internet. Se travar para os amigos, escolha uma menor.
        </p>
      </div>
      <div className={styles.actions}>
        <Button
          variant="primary"
          onClick={onChoose}
          blockedReason={blockedReason}
        >
          Escolher o que mostrar
        </Button>
        <Button onClick={onClose}>Cancelar</Button>
      </div>
    </dialog>
  );
}
