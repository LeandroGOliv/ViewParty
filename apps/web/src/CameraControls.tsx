import { type Room, RoomEvent } from "livekit-client";
import { useEffect, useState } from "react";
import {
  type Camera,
  type CameraResult,
  canUseCamera,
  findCameraSide,
  findCurrentCamera,
  flipCamera,
  listCameras,
  startCamera,
  stopCamera,
  switchCamera,
} from "./camera.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { Select } from "./ui/Select.tsx";

const PROBLEMS: Partial<Record<CameraResult, string>> = {
  denied:
    "O navegador ou o sistema bloqueou a câmera. Libere a permissão deste site no cadeado ao lado do endereço.",
  missing: "Nenhuma câmera foi encontrada. Conecte uma e tente de novo.",
  busy: "A câmera está em uso por outro programa. Feche-o e tente de novo.",
  failed: "Não foi possível ligar a câmera. Tente de novo.",
};

export function CameraControls({ room, on }: { room: Room; on: boolean }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<CameraResult>();

  if (!canUseCamera()) {
    return (
      <p>
        {window.isSecureContext
          ? "Este navegador não permite usar a câmera, mas você pode assistir."
          : "A câmera só funciona em um endereço seguro, que começa com https."}
      </p>
    );
  }

  async function run(action: () => Promise<CameraResult | undefined>) {
    if (busy) return;
    setBusy(true);
    setResult(undefined);
    try {
      setResult(await action());
    } finally {
      setBusy(false);
    }
  }

  const problem = result && PROBLEMS[result];
  return (
    <>
      {problem && <Notice tone="error">{problem}</Notice>}
      {on && (
        <CameraSelect
          room={room}
          onChoose={(id) => run(() => switchCamera(room, id))}
          onFlip={() => run(() => flipCamera(room))}
        />
      )}
      <Button
        onClick={() =>
          run(async () => {
            if (!on) return startCamera(room);
            await stopCamera(room);
          })
        }
      >
        {on ? "Desligar câmera" : "Ligar câmera"}
      </Button>
    </>
  );
}

type SelectProps = {
  room: Room;
  onChoose: (id: string) => void;
  onFlip: () => void;
};

/** Only when there is a choice to make. */
function CameraSelect({ room, onChoose, onFlip }: SelectProps) {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [current, setCurrent] = useState("");

  useEffect(() => {
    let active = true;
    async function update() {
      const found = await listCameras();
      const used = found.length > 1 ? await findCurrentCamera(room) : "";
      if (!active) return;
      setCameras(found);
      setCurrent(used);
    }
    update();
    room.on(RoomEvent.MediaDevicesChanged, update);
    return () => {
      active = false;
      room.off(RoomEvent.MediaDevicesChanged, update);
    };
  }, [room]);

  if (cameras.length < 2) return null;

  // Some laptops also tell the side, but they may have another camera plugged in.
  const side = findCameraSide(room);
  if (side && window.matchMedia("(pointer: coarse)").matches) {
    return (
      <Button onClick={onFlip}>
        {side === "front" ? "Usar câmera traseira" : "Usar câmera frontal"}
      </Button>
    );
  }

  return (
    <Select
      label="Câmera"
      value={current}
      options={cameras.map(({ id, name }) => [id, name])}
      onChange={(id) => {
        setCurrent(id);
        onChoose(id);
      }}
    />
  );
}
