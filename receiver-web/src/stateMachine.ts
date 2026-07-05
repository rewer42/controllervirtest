import {
  clamp01,
  isControlMessage,
  type ControlMessage,
  type HapticMode,
  type PatternMode,
} from "@haptic/shared";
import { AutoModeController } from "./autoMode.js";
import { ManualPulseController } from "./manualPulse.js";
import { blendModes, isPatternMode, sampleMode } from "./modes.js";
import type { HapticSample } from "./sinks/types.js";

export type EngineSnapshot = {
  mode: HapticMode;
  autoPattern: PatternMode | null;
  power: number;
  xy: { x: number; y: number };
  pulseDurationMs: number;
  intervalMs: number;
  paused: boolean;
};

const IDLE_SAMPLE: HapticSample = { strong: 0, weak: 0 };

export class StateMachine {
  private time = 0;
  private paused = false;
  private mode: HapticMode = "wave";
  private intensity = 0.5;
  private xy = { x: 0.5, y: 0.5 };
  private pulseDurationMs = 100;
  private readonly autoMode = new AutoModeController();
  private readonly manualPulse = new ManualPulseController();
  private onStop: (() => void) | null = null;

  setOnStop(handler: () => void): void {
    this.onStop = handler;
  }

  isPaused(): boolean {
    return this.paused;
  }

  /** Remote pause from mobile (`pause.value` = paused). */
  setRemotePaused(nextPaused: boolean): void {
    if (this.paused === nextPaused) {
      return;
    }
    this.paused = nextPaused;
    if (this.paused) {
      this.onStop?.();
    }
  }

  applyMessage(payload: unknown): void {
    if (!isControlMessage(payload)) {
      return;
    }

    if (payload.type === "pause") {
      this.setRemotePaused(payload.value);
      return;
    }

    if (payload.type === "stop") {
      this.setRemotePaused(true);
      return;
    }

    switch (payload.type) {
      case "xy":
        this.xy.x = clamp01(payload.x);
        this.xy.y = clamp01(payload.y);
        if (this.mode === "manual") {
          this.manualPulse.setXy(this.xy.x, this.xy.y);
        }
        break;
      case "mode":
        this.setMode(payload.value);
        break;
      case "intensity":
        this.intensity = clamp01(payload.value);
        break;
      case "pulseDuration":
        this.pulseDurationMs = payload.value;
        this.manualPulse.setPulseDuration(payload.value);
        break;
      default:
        break;
    }
  }

  applyLocalControl(message: ControlMessage): void {
    this.applyMessage(message);
  }

  tick(dt: number): HapticSample {
    if (this.paused) {
      return IDLE_SAMPLE;
    }

    if (this.mode === "manual") {
      return this.manualPulse.tick(dt);
    }

    this.time += dt;
    this.autoMode.tick(dt);

    const power = clamp01(this.intensity);

    if (this.mode === "auto") {
      return blendModes(this.time, power, this.autoMode.getBlendWeights());
    }

    if (isPatternMode(this.mode)) {
      return sampleMode(this.mode, this.time, power);
    }

    return IDLE_SAMPLE;
  }

  getSnapshot(): EngineSnapshot {
    const power =
      this.mode === "manual"
        ? this.manualPulse.getIntensity()
        : clamp01(this.intensity);

    return {
      mode: this.mode,
      autoPattern:
        this.mode === "auto" ? this.autoMode.getActivePattern() : null,
      power,
      xy: { x: this.xy.x, y: this.xy.y },
      pulseDurationMs: this.pulseDurationMs,
      intervalMs: this.manualPulse.getIntervalMs(),
      paused: this.paused,
    };
  }

  getMode(): HapticMode {
    return this.mode;
  }

  getIntensity(): number {
    return this.intensity;
  }

  getPulseDurationMs(): number {
    return this.pulseDurationMs;
  }

  getXy(): { x: number; y: number } {
    return { ...this.xy };
  }

  private setMode(value: HapticMode): void {
    this.mode = value;
    if (value === "auto") {
      this.autoMode.setEnabled(true);
    } else {
      this.autoMode.setEnabled(false);
    }
    if (value === "manual") {
      this.manualPulse.reset();
      this.manualPulse.setPulseDuration(this.pulseDurationMs);
      this.manualPulse.setXy(this.xy.x, this.xy.y);
    }
  }
}

export type { ControlMessage };
