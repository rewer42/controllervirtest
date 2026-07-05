import { describe, expect, it } from "vitest";
import { RATE_LIMIT_MSG_PER_SEC } from "@haptic/shared";
import { RateLimiter } from "./rateLimit.js";

describe("RateLimiter", () => {
  it("allows up to RATE_LIMIT_MSG_PER_SEC messages per second", () => {
    const limiter = new RateLimiter();
    const now = Date.now();

    for (let i = 0; i < RATE_LIMIT_MSG_PER_SEC; i += 1) {
      expect(limiter.allow("socket-1", now + i)).toBe(true);
    }

    expect(limiter.allow("socket-1", now + RATE_LIMIT_MSG_PER_SEC)).toBe(false);
  });

  it("tracks sockets independently", () => {
    const limiter = new RateLimiter();
    const now = Date.now();

    for (let i = 0; i < RATE_LIMIT_MSG_PER_SEC; i += 1) {
      limiter.allow("a", now);
    }

    expect(limiter.allow("a", now)).toBe(false);
    expect(limiter.allow("b", now)).toBe(true);
  });
});
