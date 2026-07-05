type ActuatorListener = (connected: boolean) => void;

let selectedActuator: GamepadHapticActuator | null = null;

const listeners = new Set<ActuatorListener>();

type GamepadWithHaptics = Gamepad & {
  hapticActuators?: GamepadHapticActuator[];
  vibrationActuator?: GamepadHapticActuator;
};

function pickActuator(): GamepadHapticActuator | null {
  if (!("getGamepads" in navigator)) {
    return null;
  }

  const pads = navigator.getGamepads();
  for (const pad of pads) {
    if (!pad) {
      continue;
    }
    const extended = pad as GamepadWithHaptics;
    const actuators = extended.hapticActuators;
    if (actuators && actuators.length > 0) {
      return actuators[0] ?? null;
    }
    if (extended.vibrationActuator) {
      return extended.vibrationActuator;
    }
  }
  return null;
}

function refresh(): void {
  const next = pickActuator();
  const changed = next !== selectedActuator;
  selectedActuator = next;
  if (changed) {
    for (const listener of listeners) {
      listener(next !== null);
    }
  }
}

export function initGamepadDetection(): void {
  window.addEventListener("gamepadconnected", () => refresh());
  window.addEventListener("gamepaddisconnected", () => refresh());
  refresh();
}

export function pollGamepad(): void {
  refresh();
}

export function getActuator(): GamepadHapticActuator | null {
  return selectedActuator;
}

export function isGamepadConnected(): boolean {
  return selectedActuator !== null;
}

export function onGamepadChange(listener: ActuatorListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
