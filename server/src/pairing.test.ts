import { describe, expect, it } from "vitest";
import { handleJoin, handlePair } from "./pairing.js";
import { RoomManager } from "./rooms.js";

describe("pairing", () => {
  it("creates room when receiver pairs without code", () => {
    const rooms = new RoomManager();
    const result = handlePair(rooms, "recv-1", {
      type: "pair",
      code: "",
      role: "receiver",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.code).toHaveLength(8);
      expect(rooms.getRoom(result.code)?.receiverSocketId).toBe("recv-1");
    }
  });

  it("rejects mobile pair without code", () => {
    const rooms = new RoomManager();
    const result = handlePair(rooms, "mobile-1", {
      type: "pair",
      code: "",
      role: "mobile",
    });

    expect(result).toEqual({
      ok: false,
      reason: "Pairing code required for mobile clients",
    });
  });

  it("joins mobile to existing room", () => {
    const rooms = new RoomManager();
    const paired = handlePair(rooms, "recv-1", {
      type: "pair",
      code: "",
      role: "receiver",
    });
    expect(paired.ok).toBe(true);
    if (!paired.ok) return;

    const joined = handleJoin(rooms, "mobile-1", {
      type: "join",
      code: paired.code,
      role: "mobile",
    });

    expect(joined).toEqual({ ok: true, code: paired.code });
    expect(rooms.getRoom(paired.code)?.mobileSocketId).toBe("mobile-1");
  });

  it("rejects join to unknown room", () => {
    const rooms = new RoomManager();
    const result = handleJoin(rooms, "mobile-1", {
      type: "join",
      code: "ZZZZZZZZ",
      role: "mobile",
    });

    expect(result).toEqual({ ok: false, reason: "Unknown room" });
  });
});
