import { createSocket } from "node:dgram";

/** The address that this computer uses to reach others. Nothing is sent. */
export function findAddress() {
  return new Promise((resolve, reject) => {
    const socket = createSocket("udp4");
    socket.on("error", reject);
    socket.connect(9, "192.0.2.1", () => {
      resolve(socket.address().address);
      socket.close();
    });
  });
}
