import type { HapticMode, PatternMode } from "./protocol.js";



/** Pairing code length (A–Z, 0–9). */

export const PAIRING_CODE_LENGTH = 8;



/** Allowed characters in pairing codes. */

export const PAIRING_CODE_CHARSET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";



/** Max inbound messages per socket per second (server rate limit). */

export const RATE_LIMIT_MSG_PER_SEC = 30;



/** Mobile XY pad send throttle interval (ms). */

export const XY_THROTTLE_MS = 30;



/** Pattern modes (wave/pulse/buzz/chaos). */

export const PATTERN_MODES: readonly PatternMode[] = [

  "wave",

  "pulse",

  "buzz",

  "chaos",

] as const;



/** All six user-facing modes. */

export const HAPTIC_MODES: readonly HapticMode[] = [

  ...PATTERN_MODES,

  "auto",

  "manual",

] as const;



/** Auto mode pattern switch interval (ms). */

export const AUTO_SWITCH_INTERVAL_MS = 20_000;



/** Manual pulse on-duration limits (ms). */

export const MANUAL_PULSE_MIN_MS = 0;

export const MANUAL_PULSE_MAX_MS = 3000;



/** Manual XY X maps to off-interval between pulses (ms). */

export const MANUAL_INTERVAL_MAX_MS = 3000;

/**
 * Power curve for manual Y → intensity: `1 - (1-y)^k`.
 * k fits y=0.3 → 60%, y=1 → 100%.
 */
export const MANUAL_INTENSITY_CURVE_K =
  Math.log(0.4) / Math.log(0.7);

/**
 * Power curve for manual X → interval: `max * (1-x)^k`.
 * k fits x=0.3 → 1000 ms, x=1 → 0 ms.
 */
export const MANUAL_INTERVAL_CURVE_K =
  Math.log(1 / 3) / Math.log(0.7);



/** Default server port. */

export const DEFAULT_SERVER_PORT = 3001;


