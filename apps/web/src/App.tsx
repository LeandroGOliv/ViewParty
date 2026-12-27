import { Home } from "./Home.tsx";
import { RoomPage } from "./RoomPage.tsx";
import { useRoomCode } from "./route.ts";

export function App() {
  const code = useRoomCode();
  return code === null ? <Home /> : <RoomPage key={code} code={code} />;
}
