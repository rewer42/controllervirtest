import type { Role } from "@haptic/shared";

export type Room = {
  code: string;
  mobileSocketId: string | null;
  receiverSocketId: string | null;
};

export type AssignRoleResult =
  | { ok: true }
  | { ok: false; reason: "room-not-found" | "role-taken" };

export type RemovedSocket = {
  room: Room;
  role: Role;
};

export class RoomManager {
  private readonly rooms = new Map<string, Room>();
  private readonly socketToCode = new Map<string, string>();

  createRoom(code: string): Room {
    const room: Room = {
      code,
      mobileSocketId: null,
      receiverSocketId: null,
    };
    this.rooms.set(code, room);
    return room;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  hasRoom(code: string): boolean {
    return this.rooms.has(code);
  }

  deleteRoom(code: string): void {
    const room = this.rooms.get(code);
    if (!room) {
      return;
    }

    if (room.mobileSocketId) {
      this.socketToCode.delete(room.mobileSocketId);
    }
    if (room.receiverSocketId) {
      this.socketToCode.delete(room.receiverSocketId);
    }

    this.rooms.delete(code);
  }

  assignRole(code: string, role: Role, socketId: string): AssignRoleResult {
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, reason: "room-not-found" };
    }

    const slot = role === "mobile" ? "mobileSocketId" : "receiverSocketId";
    const existing = room[slot];

    if (existing !== null && existing !== socketId) {
      return { ok: false, reason: "role-taken" };
    }

    room[slot] = socketId;
    this.socketToCode.set(socketId, code);
    return { ok: true };
  }

  getRoomBySocket(socketId: string): Room | undefined {
    const code = this.socketToCode.get(socketId);
    if (!code) {
      return undefined;
    }
    return this.rooms.get(code);
  }

  getPeerSocketId(room: Room, senderRole: Role): string | null {
    return senderRole === "mobile"
      ? room.receiverSocketId
      : room.mobileSocketId;
  }

  removeSocket(socketId: string): RemovedSocket | null {
    const code = this.socketToCode.get(socketId);
    if (!code) {
      return null;
    }

    const room = this.rooms.get(code);
    if (!room) {
      this.socketToCode.delete(socketId);
      return null;
    }

    let role: Role | null = null;

    if (room.mobileSocketId === socketId) {
      room.mobileSocketId = null;
      role = "mobile";
    }
    if (room.receiverSocketId === socketId) {
      room.receiverSocketId = null;
      role = "receiver";
    }

    this.socketToCode.delete(socketId);

    if (room.mobileSocketId === null && room.receiverSocketId === null) {
      this.rooms.delete(code);
    }

    return role ? { room, role } : null;
  }

  get size(): number {
    return this.rooms.size;
  }
}
