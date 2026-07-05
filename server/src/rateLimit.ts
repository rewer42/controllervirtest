import { RATE_LIMIT_MSG_PER_SEC } from "@haptic/shared";

const WINDOW_MS = 1000;

export class RateLimiter {
  private readonly buckets = new Map<string, number[]>();

  /** Returns true if the message is allowed, false if rate-limited. */
  allow(socketId: string, now = Date.now()): boolean {
    const windowStart = now - WINDOW_MS;
    const timestamps = this.buckets.get(socketId) ?? [];
    const recent = timestamps.filter((t) => t > windowStart);

    if (recent.length >= RATE_LIMIT_MSG_PER_SEC) {
      this.buckets.set(socketId, recent);
      return false;
    }

    recent.push(now);
    this.buckets.set(socketId, recent);
    return true;
  }

  clear(socketId: string): void {
    this.buckets.delete(socketId);
  }
}
