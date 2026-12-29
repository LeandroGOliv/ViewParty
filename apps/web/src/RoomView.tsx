import type { Room } from "livekit-client";
import { useEffect, useRef, useState } from "react";
import { CameraControls } from "./CameraControls.tsx";
import { Diagnostics } from "./Diagnostics.tsx";
import { Invite } from "./Invite.tsx";
import { People } from "./People.tsx";
import styles from "./RoomView.module.css";
import { ShareControls } from "./ShareControls.tsx";
import { Streams } from "./Streams.tsx";
import { MAX_SCREENS } from "./screen-share.ts";
import { ThemeSwitch } from "./ThemeSwitch.tsx";
import { Button } from "./ui/Button.tsx";
import { IconButton } from "./ui/IconButton.tsx";
import { Notice } from "./ui/Notice.tsx";
import {
  usePeople,
  useReconnecting,
  useSoundBlocked,
  useStreams,
} from "./use-room.ts";

type Props = {
  room: Room;
  code: string;
  closesAt: number;
  onLeave: () => void;
};

export function RoomView({ room, code, closesAt, onLeave }: Props) {
  const people = usePeople(room);
  const { screens, cameras } = useStreams(room, people);
  const streams = [...screens, ...cameras];
  const onAir = streams.length > 0;
  const reconnecting = useReconnecting(room);
  const soundBlocked = useSoundBlocked(room);
  const closing = useClosing(closesAt);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className={styles.room}>
      <header className={styles.top}>
        <p className={styles.logo}>ViewParty</p>
        <People people={people} />
        <div className={styles.theme}>
          <ThemeSwitch />
        </div>
      </header>
      {(reconnecting || soundBlocked || closing) && (
        <div className={styles.warnings}>
          {reconnecting && <Notice>Reconectando…</Notice>}
          {closing && (
            <Notice>
              Esta sala fecha às {formatTime(closesAt)}. Para continuar depois
              disso, crie outra.
            </Notice>
          )}
          {soundBlocked && (
            <Button variant="primary" onClick={() => room.startAudio()}>
              Ativar o som
            </Button>
          )}
        </div>
      )}
      {onAir ? (
        <>
          <Streams streams={streams} />
          <Diagnostics streams={streams} />
        </>
      ) : (
        <section className={styles.empty}>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>
            {people.length === 1
              ? "Só você por aqui"
              : "Ninguém está transmitindo"}
          </h1>
          <p>
            Mande o link para os amigos. A sala some 30 minutos depois de ficar
            vazia.
          </p>
          <Invite code={code} />
        </section>
      )}
      <div className={styles.bottom}>
        <div className={styles.controls}>
          <ShareControls
            room={room}
            sharing={screens.some(({ person }) => person.isMe)}
            full={screens.length >= MAX_SCREENS}
          />
          <CameraControls
            room={room}
            on={cameras.some(({ person }) => person.isMe)}
          />
          <IconButton
            icon="leave"
            label="Sair"
            variant="danger"
            onClick={onLeave}
          />
        </div>
        {onAir && (
          <div className={styles.invite}>
            <Invite code={code} compact />
          </div>
        )}
      </div>
    </main>
  );
}

const WARNING_MS = 10 * 60_000;

/** Whether the room is about to reach its maximum duration. */
function useClosing(closesAt: number): boolean {
  const warnsAt = closesAt - WARNING_MS;
  const [closing, setClosing] = useState(() => Date.now() >= warnsAt);

  useEffect(() => {
    const timer = setTimeout(() => setClosing(true), warnsAt - Date.now());
    return () => clearTimeout(timer);
  }, [warnsAt]);

  return closing;
}

const formatTime = (time: number) =>
  new Date(time).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
