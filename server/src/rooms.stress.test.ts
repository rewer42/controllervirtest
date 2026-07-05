import { describe, expect, it } from "vitest";
import { RoomManager } from "./rooms.js";

describe("RoomManager stress", () => {
  it("cleans up all rooms after connect/disconnect cycles", () => {
    const rooms = new RoomManager();

    for (let i = 0; i < 200; i += 1) {
      const code = `ROOM${String(i).padStart(4, "0")}`;
      rooms.createRoom(code);
      rooms.assignRole(code, "receiver", `recv-${i}`);
      rooms.assignRole(code, "mobile", `mobile-${i}`);
      rooms.removeSocket(`recv-${i}`);
      rooms.removeSocket(`mobile-${i}`);
    }

    expect(rooms.size).toBe(0);
  });

  it("reassigns role after reconnect with new socket id", () => {
    const rooms = new RoomManager();
    rooms.createRoom("RECONN01");
    rooms.assignRole("RECONN01", "receiver", "old-recv");
    rooms.assignRole("RECONN01", "mobile", "mobile-1");
    rooms.removeSocket("old-recv");

    const result = rooms.assignRole("RECONN01", "receiver", "new-recv");
    expect(result).toEqual({ ok: true });
    expect(rooms.getRoom("RECONN01")?.receiverSocketId).toBe("new-recv");
    expect(rooms.hasRoom("RECONN01")).toBe(true);
  });
});
