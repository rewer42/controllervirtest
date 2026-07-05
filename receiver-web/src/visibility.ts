import type { HapticEngine } from "./engine.js";
import { hapticOutput } from "./hapticOutput.js";

export function initVisibilityHandlers(engine: HapticEngine): void {
  const onChange = () => {
    if (document.hidden) {
      engine.pause();
      hapticOutput.stop();
    } else {
      engine.resume();
    }
  };

  document.addEventListener("visibilitychange", onChange);
}
