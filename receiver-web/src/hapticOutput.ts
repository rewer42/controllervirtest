import { clamp01 } from "@haptic/shared";
import { outputTargetManager } from "./outputTarget.js";
import { GamepadSink } from "./sinks/gamepadSink.js";
import { PhoneSink } from "./sinks/phoneSink.js";
import type { HapticSink } from "./sinks/types.js";

export class HapticOutput {
  private readonly gamepadSink = new GamepadSink();
  private readonly phoneSink = new PhoneSink();
  private lastTarget = outputTargetManager.getTarget();
  /** Local motor mute — independent of remote pause commands. */
  private enabled = true;

  constructor() {
    outputTargetManager.subscribe((target) => {
      if (target !== this.lastTarget) {
        this.getSink(this.lastTarget).stop();
        this.lastTarget = target;
      }
    });
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setEnabled(next: boolean): void {
    if (this.enabled === next) {
      return;
    }
    this.enabled = next;
    if (!this.enabled) {
      this.stop();
    }
  }

  unlockPhone(): void {
    this.phoneSink.unlock();
  }

  play(strong: number, weak: number): void {
    if (!this.enabled) {
      return;
    }
    const s = clamp01(strong);
    const w = clamp01(weak);
    this.getActiveSink().play(s, w);
  }

  stop(): void {
    this.gamepadSink.stop();
    this.phoneSink.stop();
  }

  getActiveSink(): HapticSink {
    return this.getSink(outputTargetManager.getTarget());
  }

  private getSink(target: "gamepad" | "phone"): HapticSink {
    return target === "gamepad" ? this.gamepadSink : this.phoneSink;
  }
}

export const hapticOutput = new HapticOutput();
