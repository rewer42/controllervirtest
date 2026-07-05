import { isMessage, type ServerEvent } from "@haptic/shared";
import type { Server, Socket } from "socket.io";
import { handleJoin, handlePair } from "./pairing.js";
import { RateLimiter } from "./rateLimit.js";
import { relayMessage } from "./relay.js";
import { RoomManager } from "./rooms.js";

function emitServerEvent(socket: Socket, event: ServerEvent): void {
  socket.emit("server", event);
}

function roomHasBothPeers(
  rooms: RoomManager,
  code: string,
): boolean {
  const room = rooms.getRoom(code);
  return !!(room?.mobileSocketId && room.receiverSocketId);
}

function emitPaired(
  socket: Socket,
  rooms: RoomManager,
  code: string,
): void {
  emitServerEvent(socket, {
    type: "paired",
    code,
    peerConnected: roomHasBothPeers(rooms, code),
  });
}

function notifyPeerJoined(
  io: Server,
  rooms: RoomManager,
  code: string,
): void {
  const room = rooms.getRoom(code);
  if (!room?.mobileSocketId || !room.receiverSocketId) {
    return;
  }

  const event: ServerEvent = { type: "peer-joined" };
  io.to(room.mobileSocketId).emit("server", event);
  io.to(room.receiverSocketId).emit("server", event);
}

export function registerSocketHandler(
  io: Server,
  rooms = new RoomManager(),
  rateLimiter = new RateLimiter(),
): RoomManager {
  io.on("connection", (socket) => {
    console.log(`[socket] connected ${socket.id}`);

    socket.on("message", (payload: unknown) => {
      if (!rateLimiter.allow(socket.id)) {
        emitServerEvent(socket, { type: "rate-limited" });
        return;
      }

      if (!isMessage(payload)) {
        emitServerEvent(socket, { type: "error", message: "Invalid message" });
        return;
      }

      if (payload.type === "pair") {
        const result = handlePair(rooms, socket.id, payload);
        if (result.ok) {
          emitPaired(socket, rooms, result.code);
          notifyPeerJoined(io, rooms, result.code);
        } else {
          emitServerEvent(socket, { type: "error", message: result.reason });
        }
        return;
      }

      if (payload.type === "join") {
        const result = handleJoin(rooms, socket.id, payload);
        if (result.ok) {
          emitPaired(socket, rooms, result.code);
          notifyPeerJoined(io, rooms, result.code);
        } else {
          emitServerEvent(socket, { type: "error", message: result.reason });
        }
        return;
      }

      relayMessage(io, rooms, socket, payload);
    });

    socket.on("disconnect", () => {
      rateLimiter.clear(socket.id);

      const removed = rooms.removeSocket(socket.id);
      if (!removed) {
        console.log(`[socket] disconnected ${socket.id}`);
        return;
      }

      const peerId = rooms.getPeerSocketId(removed.room, removed.role);
      if (peerId) {
        io.to(peerId).emit("server", {
          type: "peer-disconnected",
          role: removed.role,
        } satisfies ServerEvent);
      }

      console.log(`[socket] disconnected ${socket.id} (room ${removed.room.code})`);
    });
  });

  return rooms;
}
