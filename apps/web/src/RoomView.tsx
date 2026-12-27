import type { Room } from "livekit-client";
import { useEffect, useRef } from "react";
import { Invite } from "./Invite.tsx";
import { People } from "./People.tsx";
import styles from "./RoomView.module.css";
import { ShareControls } from "./ShareControls.tsx";
import { StreamTile } from "./StreamTile.tsx";
import { MAX_SCREENS } from "./screen-share.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import {
  usePeople,
  useReconnecting,
  useScreens,
  useSoundBlocked,
} from "./use-room.ts";

type Props = { room: Room; code: string; onLeave: () => void };

export function RoomView({ room, code, onLeave }: Props) {
  const people = usePeople(room);
  const screens = useScreens(room, people);
  const reconnecting = useReconnecting(room);
  const soundBlocked = useSoundBlocked(room);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className={styles.room}>
      <header className={styles.top}>
        <p className={styles.logo}>ViewParty</p>
        <People people={people} />
        {screens.length > 0 && <Invite code={code} compact />}
      </header>
      {reconnecting && <Notice>Reconectando…</Notice>}
      {soundBlocked && (
        <Button variant="primary" onClick={() => room.startAudio()}>
          Ativar o som
        </Button>
      )}
      {screens.length > 0 ? (
        <section className={styles.streams} aria-label="Transmissões">
          {screens.map((stream) => (
            <StreamTile
              key={stream.person.participant.identity}
              stream={stream}
            />
          ))}
        </section>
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
      <div className={styles.controls}>
        <ShareControls
          room={room}
          sharing={screens.some(({ person }) => person.isMe)}
          full={screens.length >= MAX_SCREENS}
        />
        <Button onClick={onLeave}>Sair</Button>
      </div>
    </main>
  );
}
