import type { Room } from "livekit-client";
import { useEffect, useRef } from "react";
import { Invite } from "./Invite.tsx";
import { People } from "./People.tsx";
import styles from "./RoomView.module.css";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import { usePeople, useReconnecting } from "./use-room.ts";

type Props = { room: Room; code: string; onLeave: () => void };

export function RoomView({ room, code, onLeave }: Props) {
  const people = usePeople(room);
  const reconnecting = useReconnecting(room);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className={styles.room}>
      <header className={styles.top}>
        <p className={styles.logo}>ViewParty</p>
        <People people={people} />
      </header>
      {reconnecting && <Notice>Reconectando…</Notice>}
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
      <div className={styles.controls}>
        <Button onClick={onLeave}>Sair</Button>
      </div>
    </main>
  );
}
