import { clamp01 } from "@haptic/shared";

const EMA_ALPHA = 0.45;

export type XYPoint = { x: number; y: number };

export type XYPadOptions = {
  pad: HTMLElement;
  dot: HTMLElement;
  onChange: (point: XYPoint) => void;
};

export class XYPad {
  private readonly pad: HTMLElement;
  private readonly dot: HTMLElement;
  private readonly onChange: (point: XYPoint) => void;
  private dragging = false;
  private smooth = { x: 0.5, y: 0.5 };

  constructor(options: XYPadOptions) {
    this.pad = options.pad;
    this.dot = options.dot;
    this.onChange = options.onChange;
    this.syncDot();

    this.pad.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.pad.setPointerCapture(e.pointerId);
      this.applyClient(e.clientX, e.clientY);
    });

    this.pad.addEventListener("pointermove", (e) => {
      if (!this.dragging) {
        return;
      }
      this.applyClient(e.clientX, e.clientY);
    });

    this.pad.addEventListener("pointerup", () => {
      this.dragging = false;
    });

    this.pad.addEventListener("pointercancel", () => {
      this.dragging = false;
    });
  }

  setPoint(x: number, y: number): void {
    this.smooth = { x: clamp01(x), y: clamp01(y) };
    this.syncDot();
  }

  private applyClient(clientX: number, clientY: number): void {
    const rect = this.pad.getBoundingClientRect();
    const rawX = clamp01((clientX - rect.left) / rect.width);
    const rawY = clamp01(1 - (clientY - rect.top) / rect.height);

    this.smooth.x += (rawX - this.smooth.x) * EMA_ALPHA;
    this.smooth.y += (rawY - this.smooth.y) * EMA_ALPHA;

    this.syncDot();
    this.onChange({ x: this.smooth.x, y: this.smooth.y });
  }

  private syncDot(): void {
    this.dot.style.left = `${this.smooth.x * 100}%`;
    this.dot.style.top = `${(1 - this.smooth.y) * 100}%`;
  }
}
