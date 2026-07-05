import {
  mapManualIntensity,
  mapManualIntervalMs,
  MANUAL_PULSE_MAX_MS,
  MANUAL_PULSE_MIN_MS,
} from "@haptic/shared";
import type { HapticSample } from "./sinks/types.js";

export class ManualPulseController {
  private phaseMs = 0;
  private onMs = MANUAL_PULSE_MIN_MS;
  private intervalMs = mapManualIntervalMs(0.5);
  private intensity = mapManualIntensity(0.5);

  reset(): void {
    this.phaseMs = 0;
  }

  setPulseDuration(ms: number): void {
    this.onMs = Math.min(
      MANUAL_PULSE_MAX_MS,
      Math.max(MANUAL_PULSE_MIN_MS, ms),
    );
  }

  setXy(x: number, y: number): void {
    this.intensity = mapManualIntensity(y);
    this.intervalMs = mapManualIntervalMs(x);
  }

  getIntensity(): number {
    return this.intensity;
  }

  getIntervalMs(): number {
    return this.intervalMs;
  }

  getOnMs(): number {
    return this.onMs;
  }

  tick(dt: number): HapticSample {
    const dtMs = dt * 1000;
    this.phaseMs += dtMs;

    const totalCycle = this.onMs + this.intervalMs;
    if (totalCycle <= 0 || this.intensity <= 0) {
      return { strong: 0, weak: 0 };
    }

    const pos = this.phaseMs % totalCycle;
    if (pos < this.onMs) {
      return {
        strong: this.intensity,
        weak: this.intensity * 0.9,
      };
    }

    return { strong: 0, weak: 0 };
  }
}
