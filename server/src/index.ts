import { DEFAULT_SERVER_PORT } from "@haptic/shared";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { registerSocketHandler } from "./socketHandler.js";

const port = Number(process.env.PORT ?? DEFAULT_SERVER_PORT);

const httpServer = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("HAPTIC SYSTEM relay server\n");
});

const io = new Server(httpServer, {
  cors: { origin: "*" },
  transports: ["websocket"],
});

registerSocketHandler(io);

httpServer.listen(port, () => {
  console.log(`[server] listening on port ${port}`);
});
