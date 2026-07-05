import {

  HAPTIC_MODES,

  MANUAL_PULSE_MAX_MS,

  MANUAL_PULSE_MIN_MS,

  PAIRING_CODE_CHARSET,

  PAIRING_CODE_LENGTH,

} from "./constants.js";

import type { ControlMessage, HapticMode, Message, Role } from "./protocol.js";



const PAIRING_CODE_RE = new RegExp(

  `^[${PAIRING_CODE_CHARSET}]{${PAIRING_CODE_LENGTH}}$`,

);



const ROLES: readonly Role[] = ["mobile", "receiver"];



/** Clamp a number to the normalized 0..1 range. */

export function clamp01(value: number): number {

  if (value < 0) return 0;

  if (value > 1) return 1;

  return value;

}



/** Validate an 8-character pairing code (A–Z, 0–9). */

export function isValidPairingCode(code: string): boolean {

  return PAIRING_CODE_RE.test(code);

}



function isRole(value: unknown): value is Role {

  return typeof value === "string" && ROLES.includes(value as Role);

}



function isHapticMode(value: unknown): value is HapticMode {

  return (

    typeof value === "string" &&

    HAPTIC_MODES.includes(value as HapticMode)

  );

}



function isRecord(value: unknown): value is Record<string, unknown> {

  return typeof value === "object" && value !== null && !Array.isArray(value);

}



function isNormalizedNumber(value: unknown): value is number {

  return typeof value === "number" && Number.isFinite(value);

}



function isPulseDuration(value: unknown): value is number {

  return (

    typeof value === "number" &&

    Number.isFinite(value) &&

    value >= MANUAL_PULSE_MIN_MS &&

    value <= MANUAL_PULSE_MAX_MS

  );

}



/** Type guard for relay control / pairing messages. */

export function isMessage(value: unknown): value is Message {

  if (!isRecord(value) || typeof value.type !== "string") {

    return false;

  }



  switch (value.type) {

    case "pair":

    case "join":

      return (

        typeof value.code === "string" &&

        isRole(value.role)

      );

    case "mode":

      return isHapticMode(value.value);

    case "stop":

      return true;

    case "pause":

      return typeof value.value === "boolean";

    case "xy":

      return isNormalizedNumber(value.x) && isNormalizedNumber(value.y);

    case "intensity":

      return isNormalizedNumber(value.value);

    case "pulseDuration":

      return isPulseDuration(value.value);

    default:

      return false;

  }

}



/** Type guard for messages relayed mobile → receiver. */

export function isControlMessage(value: unknown): value is ControlMessage {

  return (

    isMessage(value) &&

    value.type !== "pair" &&

    value.type !== "join"

  );

}


