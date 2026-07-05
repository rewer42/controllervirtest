import {
  MANUAL_INTERVAL_CURVE_K,
  MANUAL_INTERVAL_MAX_MS,
  MANUAL_INTENSITY_CURVE_K,
} from "./constants.js";
import { clamp01 } from "./validation.js";

/**
 * Map pad Y (0 bottom → 1 top) to intensity.
 * Ease-out: y=0.3 ≈ 80%, y=1 → 100%.
 */
export function mapManualIntensity(y: number): number {
  const t = clamp01(y);
  if (t <= 0) {
    return 0;
  }
  if (t >= 1) {
    return 1;
  }
  return 1 - (1 - t) ** MANUAL_INTENSITY_CURVE_K;
}

/**
 * Map pad X (0 left slow → 1 right fast) to off-interval between pulses (ms).
 * Ease-out on fast side: x=0.3 ≈ 1000 ms, x=1 → 0 ms, x=0 → max.
 */
export function mapManualIntervalMs(x: number): number {
  const t = clamp01(x);
  if (t <= 0) {
    return MANUAL_INTERVAL_MAX_MS;
  }
  if (t >= 1) {
    return 0;
  }
  return MANUAL_INTERVAL_MAX_MS * (1 - t) ** MANUAL_INTERVAL_CURVE_K;
}
