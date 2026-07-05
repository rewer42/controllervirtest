import { hapticOutput } from "./hapticOutput.js";
import { pollGamepad } from "./gamepad.js";
import { StateMachine } from "./stateMachine.js";

export class HapticEngine {
  private readonly stateMachine: StateMachine;
  private rafId: number | null = null;
  private lastFrame = 0;
  private frameCount = 0;
  private fps = 0;
  private fpsElapsed = 0;
  private paused = false;

  constructor(stateMachine: StateMachine) {
    this.stateMachine = stateMachine;
    stateMachine.setOnStop(() => hapticOutput.stop());
  }

  start(): void {
    if (this.rafId !== null) {
      return;
    }
    this.lastFrame = performance.now();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  pause(): void {
    this.paused = true;
    hapticOutput.stop();
  }

  resume(): void {
    this.paused = false;
    this.lastFrame = performance.now();
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    hapticOutput.stop();
  }

  isPaused(): boolean {
    return this.paused;
  }

  getFps(): number {
    return this.fps;
  }

  getStateMachine(): StateMachine {
    return this.stateMachine;
  }

  private loop(now: number): void {
    this.rafId = requestAnimationFrame((t) => this.loop(t));

    if (this.paused) {
      hapticOutput.stop();
      return;
    }

    if (this.stateMachine.isPaused()) {
      hapticOutput.stop();
      this.lastFrame = now;
      return;
    }

    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    pollGamepad();
    const sample = this.stateMachine.tick(dt);
    hapticOutput.play(sample.strong, sample.weak);

    this.frameCount += 1;
    this.fpsElapsed += dt;
    if (this.fpsElapsed >= 0.5) {
      this.fps = Math.round(this.frameCount / this.fpsElapsed);
      this.frameCount = 0;
      this.fpsElapsed = 0;
    }
  }
}
