import { isControlMessage, type ControlMessage, type Role } from "@haptic/shared";
import type { Server, Socket } from "socket.io";
import type { RoomManager } from "./rooms.js";

export type RelayResult =
  | { ok: true }
  | { ok: false; reason: "not-in-room" | "not-control" | "no-peer" | "wrong-sender" };

export function relayMessage(
  io: Server,
  rooms: RoomManager,
  socket: Socket,
  payload: unknown,
): RelayResult {
  if (!isControlMessage(payload)) {
    return { ok: false, reason: "not-control" };
  }

  const room = rooms.getRoomBySocket(socket.id);
  if (!room) {
    return { ok: false, reason: "not-in-room" };
  }

  const senderRole = getSocketRole(room, socket.id);
  if (!senderRole) {
    return { ok: false, reason: "not-in-room" };
  }

  if (senderRole !== "mobile") {
    return { ok: false, reason: "wrong-sender" };
  }

  const peerId = rooms.getPeerSocketId(room, senderRole);
  if (!peerId) {
    return { ok: false, reason: "no-peer" };
  }

  io.to(peerId).emit("message", payload as ControlMessage);
  return { ok: true };
}

function getSocketRole(
  room: { mobileSocketId: string | null; receiverSocketId: string | null },
  socketId: string,
): Role | null {
  if (room.mobileSocketId === socketId) {
    return "mobile";
  }
  if (room.receiverSocketId === socketId) {
    return "receiver";
  }
  return null;
}
