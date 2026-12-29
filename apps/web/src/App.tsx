import { useEffect, useState } from "react";
import { Home } from "./Home.tsx";
import { RoomPage } from "./RoomPage.tsx";
import { navigate, roomPath, useRoomCode } from "./route.ts";

export function App() {
  const code = useRoomCode();
  const [created, setCreated] = useState<{
    code: string;
    nickname: string;
    password: string;
  }>();

  // Going back home and forward again is a new visit, which asks for a nickname.
  useEffect(() => {
    if (code === null) setCreated(undefined);
  }, [code]);

  if (code === null) {
    return (
      <Home
        onCreate={(code, nickname, password) => {
          setCreated({ code, nickname, password });
          navigate(roomPath(code));
        }}
      />
    );
  }
  return (
    <RoomPage
      key={code}
      code={code}
      {...(created?.code === code
        ? { nickname: created.nickname, password: created.password }
        : {})}
    />
  );
}
