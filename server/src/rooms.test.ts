import { describe, expect, it } from "vitest";
import { RoomManager } from "./rooms.js";

describe("RoomManager", () => {
  it("isolates rooms", () => {
    const rooms = new RoomManager();
    rooms.createRoom("AAAAAAAA");
    rooms.createRoom("BBBBBBBB");

    rooms.assignRole("AAAAAAAA", "receiver", "recv-1");
    rooms.assignRole("BBBBBBBB", "mobile", "mobile-1");

    expect(rooms.getRoom("AAAAAAAA")?.receiverSocketId).toBe("recv-1");
    expect(rooms.getRoom("BBBBBBBB")?.mobileSocketId).toBe("mobile-1");
    expect(rooms.getPeerSocketId(rooms.getRoom("AAAAAAAA")!, "mobile")).toBe(
      "recv-1",
    );
  });

  it("rejects unknown room assignment", () => {
    const rooms = new RoomManager();
    const result = rooms.assignRole("UNKNOWN1", "mobile", "s1");
    expect(result).toEqual({ ok: false, reason: "room-not-found" });
  });

  it("rejects duplicate role", () => {
    const rooms = new RoomManager();
    rooms.createRoom("CCCCCCCC");
    rooms.assignRole("CCCCCCCC", "mobile", "m1");

    const result = rooms.assignRole("CCCCCCCC", "mobile", "m2");
    expect(result).toEqual({ ok: false, reason: "role-taken" });
  });

  it("deletes empty room on disconnect", () => {
    const rooms = new RoomManager();
    rooms.createRoom("DDDDDDDD");
    rooms.assignRole("DDDDDDDD", "receiver", "r1");

    rooms.removeSocket("r1");
    expect(rooms.hasRoom("DDDDDDDD")).toBe(false);
  });
});
