export type {
  ControlMessage,
  HapticMode,
  Message,
  PatternMode,
  Role,
  ServerEvent,
} from "./protocol.js";

export {
  AUTO_SWITCH_INTERVAL_MS,
  DEFAULT_SERVER_PORT,
  HAPTIC_MODES,
  MANUAL_INTERVAL_CURVE_K,
  MANUAL_INTERVAL_MAX_MS,
  MANUAL_INTENSITY_CURVE_K,
  MANUAL_PULSE_MAX_MS,
  MANUAL_PULSE_MIN_MS,
  PAIRING_CODE_CHARSET,
  PAIRING_CODE_LENGTH,
  PATTERN_MODES,
  RATE_LIMIT_MSG_PER_SEC,
  XY_THROTTLE_MS,
} from "./constants.js";

export {
  mapManualIntensity,
  mapManualIntervalMs,
} from "./manualCurve.js";

export {
  clamp01,
  isControlMessage,
  isMessage,
  isValidPairingCode,
} from "./validation.js";

export { humanizeServerError } from "./errors.js";
