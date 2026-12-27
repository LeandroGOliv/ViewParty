import type { Room } from "livekit-client";
import { useEffect, useRef } from "react";
import { CameraControls } from "./CameraControls.tsx";
import { Invite } from "./Invite.tsx";
import { People } from "./People.tsx";
import styles from "./RoomView.module.css";
import { ShareControls } from "./ShareControls.tsx";
import { StreamTile } from "./StreamTile.tsx";
import { MAX_SCREENS } from "./screen-share.ts";
import { Button } from "./ui/Button.tsx";
import { Notice } from "./ui/Notice.tsx";
import {
  type Stream,
  usePeople,
  useReconnecting,
  useSoundBlocked,
  useStreams,
} from "./use-room.ts";

type Props = { room: Room; code: string; onLeave: () => void };

export function RoomView({ room, code, onLeave }: Props) {
  const people = usePeople(room);
  const { screens, cameras } = useStreams(room, people);
  const onAir = screens.length + cameras.length > 0;
  // Cameras take the main place while there is no screen.
  const main = screens.length > 0 ? screens : cameras;
  const thumbnails = screens.length > 0 ? cameras : [];
  const reconnecting = useReconnecting(room);
  const soundBlocked = useSoundBlocked(room);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => heading.current?.focus(), []);

  return (
    <main className={styles.room}>
      <header className={styles.top}>
        <p className={styles.logo}>ViewParty</p>
        <People people={people} />
        {onAir && <Invite code={code} compact />}
      </header>
      {reconnecting && <Notice>Reconectando…</Notice>}
      {soundBlocked && (
        <Button variant="primary" onClick={() => room.startAudio()}>
          Ativar o som
        </Button>
      )}
      {onAir ? (
        <>
          <section className={styles.streams} aria-label="Transmissões">
            <Tiles streams={main} />
          </section>
          {thumbnails.length > 0 && (
            <section className={styles.thumbnails} aria-label="Câmeras">
              <Tiles streams={thumbnails} />
            </section>
          )}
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

function Tiles({ streams }: { streams: Stream[] }) {
  return streams.map((stream) => (
    <StreamTile
      key={`${stream.kind} ${stream.person.participant.identity}`}
      stream={stream}
    />
  ));
}
