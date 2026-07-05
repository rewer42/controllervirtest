import { clamp01 } from "@haptic/shared";
import { getActuator, pollGamepad } from "../gamepad.js";
import type { HapticSink } from "./types.js";

const MIN_INTERVAL_MS = 1000 / 60;

export class GamepadSink implements HapticSink {
  readonly id = "gamepad" as const;

  private lastEmit = 0;
  private pending: { strong: number; weak: number } | null = null;
  private rafId: number | null = null;

  isAvailable(): boolean {
    pollGamepad();
    return getActuator() !== null;
  }

  play(strong: number, weak: number): void {
    this.pending = { strong: clamp01(strong), weak: clamp01(weak) };
    if (this.rafId === null) {
      this.rafId = requestAnimationFrame(() => this.flush());
    }
  }

  stop(): void {
    this.pending = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const actuator = getActuator();
    if (actuator && "reset" in actuator) {
      void (actuator as GamepadHapticActuator & { reset(): Promise<void> }).reset();
    }
  }

  private flush(): void {
    this.rafId = null;
    const now = performance.now();
    if (now - this.lastEmit < MIN_INTERVAL_MS) {
      this.rafId = requestAnimationFrame(() => this.flush());
      return;
    }

    const sample = this.pending;
    if (!sample) {
      return;
    }

    const actuator = getActuator();
    if (!actuator) {
      return;
    }

    this.lastEmit = now;
    const strong = sample.strong;
    const weak = sample.weak;

    if (strong < 0.01 && weak < 0.01) {
      return;
    }

    void actuator.playEffect("dual-rumble", {
      startDelay: 0,
      duration: 16,
      weakMagnitude: weak,
      strongMagnitude: strong,
    });
  }
}
