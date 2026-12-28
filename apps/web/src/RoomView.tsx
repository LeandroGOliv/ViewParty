import type { Room } from "livekit-client";
import { useEffect, useRef } from "react";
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
  locked?: boolean;
  onLeave: () => void;
};

export function RoomView({ room, code, locked = false, onLeave }: Props) {
  const people = usePeople(room);
  const { screens, cameras } = useStreams(room, people);
  const streams = [...screens, ...cameras];
  const onAir = streams.length > 0;
  const reconnecting = useReconnecting(room);
  const soundBlocked = useSoundBlocked(room);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className={styles.room}>
      <header className={styles.top}>
        <p className={styles.logo}>ViewParty</p>
        <People people={people} />
        {onAir && <Invite code={code} locked={locked} compact />}
        <div className={styles.theme}>
          <ThemeSwitch />
        </div>
      </header>
      {(reconnecting || soundBlocked) && (
        <div className={styles.warnings}>
          {reconnecting && <Notice>Reconectando…</Notice>}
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
          <Invite code={code} locked={locked} />
        </section>
      )}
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
        <Button onClick={onLeave}>Sair</Button>
      </div>
    </main>
  );
}
