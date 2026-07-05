import {
  PAIRING_CODE_CHARSET,
  PAIRING_CODE_LENGTH,
  isValidPairingCode,
  type Message,
  type Role,
} from "@haptic/shared";
import { randomInt } from "node:crypto";
import type { AssignRoleResult, RoomManager } from "./rooms.js";

export type PairingResult =
  | { ok: true; code: string }
  | { ok: false; reason: string };

function generatePairingCode(): string {
  let code = "";
  for (let i = 0; i < PAIRING_CODE_LENGTH; i += 1) {
    code += PAIRING_CODE_CHARSET[randomInt(PAIRING_CODE_CHARSET.length)]!;
  }
  return code;
}

function createUniqueRoom(rooms: RoomManager): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const code = generatePairingCode();
    if (!rooms.hasRoom(code)) {
      rooms.createRoom(code);
      return code;
    }
  }
  throw new Error("Failed to generate unique pairing code");
}

function assignOrFail(
  rooms: RoomManager,
  code: string,
  role: Role,
  socketId: string,
): AssignRoleResult {
  return rooms.assignRole(code, role, socketId);
}

export function handlePair(
  rooms: RoomManager,
  socketId: string,
  message: Extract<Message, { type: "pair" }>,
): PairingResult {
  const { code, role } = message;

  if (!code || !isValidPairingCode(code)) {
    if (role !== "receiver") {
      return { ok: false, reason: "Pairing code required for mobile clients" };
    }

    const newCode = createUniqueRoom(rooms);
    const assigned = assignOrFail(rooms, newCode, role, socketId);
    if (!assigned.ok) {
      rooms.deleteRoom(newCode);
      return { ok: false, reason: assigned.reason };
    }

    return { ok: true, code: newCode };
  }

  if (!rooms.hasRoom(code)) {
    return { ok: false, reason: "Unknown room" };
  }

  const assigned = assignOrFail(rooms, code, role, socketId);
  if (!assigned.ok) {
    return { ok: false, reason: assigned.reason };
  }

  return { ok: true, code };
}

export function handleJoin(
  rooms: RoomManager,
  socketId: string,
  message: Extract<Message, { type: "join" }>,
): PairingResult {
  const { code, role } = message;

  if (!isValidPairingCode(code)) {
    return { ok: false, reason: "Invalid pairing code" };
  }

  if (!rooms.hasRoom(code)) {
    return { ok: false, reason: "Unknown room" };
  }

  const assigned = assignOrFail(rooms, code, role, socketId);
  if (!assigned.ok) {
    return { ok: false, reason: assigned.reason };
  }

  return { ok: true, code };
}
