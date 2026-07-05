export type HapticSample = {
  strong: number;
  weak: number;
};

export interface HapticSink {
  readonly id: "gamepad" | "phone";
  isAvailable(): boolean;
  play(strong: number, weak: number): void;
  stop(): void;
  unlock?(): void;
}
