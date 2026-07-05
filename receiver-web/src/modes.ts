import { clamp01, PATTERN_MODES, type PatternMode } from "@haptic/shared";
import type { HapticSample } from "./sinks/types.js";

function noise(t: number, seed: number): number {
  const x = Math.sin(t * 12.9898 + seed) * 43758.5453;
  return x - Math.floor(x);
}

export function sampleWave(t: number, intensity: number): HapticSample {
  const base = (Math.sin(t * Math.PI * 2 * 1.2) + 1) * 0.5;
  const n = (noise(t, 1) - 0.5) * 0.08;
  const amp = clamp01(base + n) * intensity;
  return { strong: amp * 0.4, weak: amp * 0.9 };
}

export function samplePulse(t: number, intensity: number): HapticSample {
  const phase = (t % 0.9) / 0.9;
  const burst = phase < 0.2 ? 1 : 0;
  const amp = burst * intensity;
  return { strong: amp, weak: amp * 0.35 };
}

export function sampleBuzz(t: number, intensity: number): HapticSample {
  const jitter = noise(t, 2) * 0.6 + noise(t * 3.7, 3) * 0.4;
  const amp = jitter * intensity * 0.75;
  return { strong: amp * 0.5, weak: amp };
}

export function sampleChaos(t: number, intensity: number): HapticSample {
  const r1 = noise(t * 2.1, 4);
  const r2 = noise(t * 3.3, 5);
  const amp = clamp01(r1 * 0.6 + r2 * 0.4) * intensity;
  return { strong: amp * r1, weak: amp * r2 };
}

const SAMPLERS: Record<
  PatternMode,
  (t: number, intensity: number) => HapticSample
> = {
  wave: sampleWave,
  pulse: samplePulse,
  buzz: sampleBuzz,
  chaos: sampleChaos,
};

export const MODE_ORDER: readonly PatternMode[] = PATTERN_MODES;

export function sampleMode(
  mode: PatternMode,
  t: number,
  intensity: number,
): HapticSample {
  return SAMPLERS[mode](t, intensity);
}

export function blendModes(
  t: number,
  intensity: number,
  weights: Float32Array,
): HapticSample {
  let strong = 0;
  let weak = 0;

  for (let i = 0; i < MODE_ORDER.length; i += 1) {
    const w = weights[i] ?? 0;
    if (w <= 0) {
      continue;
    }
    const sample = sampleMode(MODE_ORDER[i]!, t, intensity);
    strong += sample.strong * w;
    weak += sample.weak * w;
  }

  return { strong: clamp01(strong), weak: clamp01(weak) };
}

export function isPatternMode(mode: string): mode is PatternMode {
  return (PATTERN_MODES as readonly string[]).includes(mode);
}
