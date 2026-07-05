import { clamp01 } from "@haptic/shared";
import { isVibrationApiAvailable } from "../platform.js";
import type { HapticSink } from "./types.js";

const MIN_INTERVAL_MS = 50;
const MIN_PULSE_MS = 1;
const MAX_PULSE_MS = 50;

export class PhoneSink implements HapticSink {
  readonly id = "phone" as const;

  private lastEmit = 0;
  private pending: { strong: number; weak: number } | null = null;
  private unlocked = false;

  isAvailable(): boolean {
    return isVibrationApiAvailable();
  }

  unlock(): void {
    this.unlocked = true;
  }

  play(strong: number, weak: number): void {
    if (!this.unlocked || !this.isAvailable()) {
      return;
    }

    this.pending = { strong: clamp01(strong), weak: clamp01(weak) };
    const now = performance.now();
    if (now - this.lastEmit < MIN_INTERVAL_MS) {
      return;
    }
    this.flush(now);
  }

  stop(): void {
    this.pending = null;
    if (this.isAvailable()) {
      navigator.vibrate(0);
    }
  }

  private flush(now: number): void {
    const sample = this.pending;
    if (!sample) {
      return;
    }

    this.lastEmit = now;
    const amplitude = clamp01(sample.strong * 0.7 + sample.weak * 0.3);

    if (amplitude < 0.02) {
      navigator.vibrate(0);
      return;
    }

    const duration = Math.round(
      MIN_PULSE_MS + amplitude * (MAX_PULSE_MS - MIN_PULSE_MS),
    );
    navigator.vibrate(duration);
  }
}
