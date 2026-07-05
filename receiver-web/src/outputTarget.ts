export type { OutputTarget } from "./platform.js";
import {
  getDefaultOutputTarget,
  isGamepadApiAvailable,
  isMobileBrowser,
  isVibrationApiAvailable,
  type OutputTarget,
} from "./platform.js";
import { isGamepadConnected } from "./gamepad.js";

const STORAGE_KEY = "haptic.outputTarget";

type TargetListener = (target: OutputTarget) => void;

export class OutputTargetManager {
  private target: OutputTarget;
  private readonly listeners = new Set<TargetListener>();
  private readonly locked: boolean;

  constructor() {
    this.locked = isMobileBrowser();
    this.target = this.loadInitialTarget();
  }

  getTarget(): OutputTarget {
    return this.target;
  }

  isLocked(): boolean {
    return this.locked;
  }

  canUse(target: OutputTarget): boolean {
    if (target === "gamepad") {
      return isGamepadApiAvailable() && isGamepadConnected();
    }
    return isVibrationApiAvailable();
  }

  setTarget(next: OutputTarget): boolean {
    if (this.locked) {
      return false;
    }

    if (!this.canUse(next)) {
      return false;
    }

    if (this.target === next) {
      return true;
    }

    this.target = next;
    this.persist();
    this.notify();
    return true;
  }

  tryAutoFallback(): boolean {
    if (this.locked || this.target !== "gamepad") {
      return false;
    }
    if (this.canUse("gamepad")) {
      return false;
    }
    if (this.canUse("phone")) {
      return this.setTarget("phone");
    }
    return false;
  }

  subscribe(listener: TargetListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private loadInitialTarget(): OutputTarget {
    if (this.locked) {
      return "phone";
    }

    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "gamepad" || stored === "phone") {
      return stored;
    }
    return getDefaultOutputTarget();
  }

  private persist(): void {
    if (!this.locked) {
      localStorage.setItem(STORAGE_KEY, this.target);
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.target);
    }
  }
}

export const outputTargetManager = new OutputTargetManager();
