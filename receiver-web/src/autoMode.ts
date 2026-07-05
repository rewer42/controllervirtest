import { AUTO_SWITCH_INTERVAL_MS, PATTERN_MODES } from "@haptic/shared";
import type { PatternMode } from "@haptic/shared";

const TRANSITION_S = 2;

export class AutoModeController {
  private enabled = false;
  private elapsed = 0;
  private fromIndex = 0;
  private toIndex = 1;
  private transitionElapsed = TRANSITION_S;
  private readonly blendWeights = new Float32Array([1, 0, 0, 0]);

  setEnabled(value: boolean): void {
    if (this.enabled === value) {
      return;
    }
    this.enabled = value;
    if (value) {
      this.elapsed = 0;
      this.fromIndex = 0;
      this.toIndex = 1;
      this.transitionElapsed = TRANSITION_S;
      this.applyBlend(1);
    } else {
      this.blendWeights[0] = 1;
      this.blendWeights[1] = 0;
      this.blendWeights[2] = 0;
      this.blendWeights[3] = 0;
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  getBlendWeights(): Float32Array {
    return this.blendWeights;
  }

  getActivePattern(): PatternMode {
    let best = 0;
    for (let i = 1; i < this.blendWeights.length; i += 1) {
      if ((this.blendWeights[i] ?? 0) > (this.blendWeights[best] ?? 0)) {
        best = i;
      }
    }
    return PATTERN_MODES[best] ?? "wave";
  }

  tick(dt: number): void {
    if (!this.enabled) {
      return;
    }

    this.elapsed += dt;
    if (this.elapsed >= AUTO_SWITCH_INTERVAL_MS / 1000) {
      this.startTransition();
      this.elapsed = 0;
    }

    if (this.transitionElapsed < TRANSITION_S) {
      this.transitionElapsed += dt;
      const t = Math.min(1, this.transitionElapsed / TRANSITION_S);
      this.applyBlend(t);
    }
  }

  private startTransition(): void {
    this.fromIndex = this.toIndex;
    let next = this.toIndex;
    while (next === this.toIndex) {
      next = Math.floor(Math.random() * PATTERN_MODES.length);
    }
    this.toIndex = next;
    this.transitionElapsed = 0;
    this.applyBlend(0);
  }

  private applyBlend(t: number): void {
    for (let i = 0; i < 4; i += 1) {
      this.blendWeights[i] = 0;
    }
    this.blendWeights[this.fromIndex] = 1 - t;
    this.blendWeights[this.toIndex] = t;
  }
}
