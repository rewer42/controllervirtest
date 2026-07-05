import type { ControlMessage, HapticMode } from "@haptic/shared";
import {
  HAPTIC_MODES,
  MANUAL_PULSE_MAX_MS,
  MANUAL_PULSE_MIN_MS,
} from "@haptic/shared";
import { hapticOutput } from "./hapticOutput.js";
import type { StateMachine } from "./stateMachine.js";

export type ControlPanelOptions = {
  root: HTMLElement;
  stateMachine: StateMachine;
  isPeerConnected: () => boolean;
  onLocalChange: (message: ControlMessage) => void;
};

export class ControlPanel {
  private readonly modeButtons = new Map<HapticMode, HTMLButtonElement>();
  private readonly intensityPanel: HTMLElement;
  private readonly manualPanel: HTMLElement;
  private readonly intensitySlider: HTMLInputElement;
  private readonly intensityValue: HTMLElement;
  private readonly pulseSlider: HTMLInputElement;
  private readonly pulseValue: HTMLElement;
  private readonly testPad: HTMLElement;
  private readonly testPadDot: HTMLElement;
  private readonly liveMode: HTMLElement;
  private readonly livePower: HTMLElement;
  private readonly outputBtn: HTMLButtonElement;
  private readonly disconnectBtn: HTMLButtonElement;
  private selectedMode: HapticMode = "wave";
  private peerLocked = false;

  constructor(private readonly options: ControlPanelOptions) {
    const { root } = options;

    this.liveMode = document.getElementById("live-mode")!;
    this.livePower = document.getElementById("live-power")!;
    this.intensityPanel = root.querySelector("#intensity-panel")!;
    this.manualPanel = root.querySelector("#manual-panel")!;
    this.intensitySlider = root.querySelector("#intensity-slider")!;
    this.intensityValue = root.querySelector("#intensity-value")!;
    this.pulseSlider = root.querySelector("#pulse-slider")!;
    this.pulseValue = root.querySelector("#pulse-value")!;
    this.testPad = root.querySelector("#test-pad")!;
    this.testPadDot = root.querySelector("#test-pad-dot")!;
    this.outputBtn = root.querySelector("#output-toggle-btn")!;
    this.disconnectBtn = root.querySelector("#disconnect-btn")!;

    const modeRow = root.querySelector("#mode-buttons")!;
    for (const mode of HAPTIC_MODES) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mode-btn";
      button.dataset.mode = mode;
      button.textContent = mode.toUpperCase();
      button.addEventListener("click", () => this.selectMode(mode));
      modeRow.appendChild(button);
      this.modeButtons.set(mode, button);
    }

    this.intensitySlider.min = "0";
    this.intensitySlider.max = "100";
    this.intensitySlider.value = "50";
    this.intensitySlider.addEventListener("input", () => this.onIntensityInput());

    this.pulseSlider.min = String(MANUAL_PULSE_MIN_MS);
    this.pulseSlider.max = String(MANUAL_PULSE_MAX_MS);
    this.pulseSlider.value = "100";
    this.pulseSlider.addEventListener("input", () => this.onPulseInput());

    this.outputBtn.addEventListener("click", () => this.toggleOutput());
    this.disconnectBtn.addEventListener("click", () => {
      window.dispatchEvent(new CustomEvent("haptic:disconnect"));
    });

    this.wireTestPad();
    this.selectMode("wave", true);
    this.syncFromStateMachine();
    this.updateLockState();
  }

  refresh(): void {
    this.syncFromStateMachine();
    this.updateLockState();
    this.updateOutputButton();
  }

  setPeerLocked(locked: boolean): void {
    this.peerLocked = locked;
    this.updateLockState();
  }

  private updateLockState(): void {
    const peerConnected = this.options.isPeerConnected();
    const locked = this.peerLocked || peerConnected;
    const controls = this.options.root.querySelectorAll<HTMLElement>(
      "[data-local-control]",
    );
    for (const el of controls) {
      el.classList.toggle("readonly", locked);
      if (el instanceof HTMLInputElement || el instanceof HTMLButtonElement) {
        if (el.id === "output-toggle-btn" || el.id === "disconnect-btn") {
          continue;
        }
        el.disabled = locked;
      }
    }
    this.disconnectBtn.disabled = !peerConnected;
  }

  private selectMode(mode: HapticMode, localOnly = false): void {
    this.selectedMode = mode;
    for (const [key, button] of this.modeButtons) {
      button.classList.toggle("active", key === mode);
    }

    const isManual = mode === "manual";
    const usesIntensity = !isManual;
    this.intensityPanel.classList.toggle("hidden", !usesIntensity);
    this.manualPanel.classList.toggle("hidden", !isManual);

    if (!localOnly && !this.peerLocked && !this.options.isPeerConnected()) {
      this.emit({ type: "mode", value: mode });
      if (usesIntensity) {
        this.onIntensityInput();
      } else {
        this.onPulseInput();
        const snap = this.options.stateMachine.getSnapshot();
        this.emit({ type: "xy", x: snap.xy.x, y: snap.xy.y });
      }
    }
  }

  private onIntensityInput(): void {
    const value = Number(this.intensitySlider.value) / 100;
    this.intensityValue.textContent = `${Math.round(value * 100)}%`;
    if (!this.peerLocked && !this.options.isPeerConnected()) {
      this.emit({ type: "intensity", value });
    }
  }

  private onPulseInput(): void {
    const value = Number(this.pulseSlider.value);
    this.pulseValue.textContent = `${value} ms`;
    if (
      this.selectedMode === "manual" &&
      !this.peerLocked &&
      !this.options.isPeerConnected()
    ) {
      this.emit({ type: "pulseDuration", value });
    }
  }

  private toggleOutput(): void {
    hapticOutput.setEnabled(!hapticOutput.isEnabled());
    this.updateOutputButton();
  }

  private updateOutputButton(): void {
    const on = hapticOutput.isEnabled();
    this.outputBtn.textContent = on ? "Output: ON" : "Output: OFF";
    this.outputBtn.classList.toggle("active", on);
  }

  private emit(message: ControlMessage): void {
    this.options.onLocalChange(message);
  }

  private syncFromStateMachine(): void {
    const snap = this.options.stateMachine.getSnapshot();
    this.selectedMode = snap.mode;
    for (const [key, button] of this.modeButtons) {
      button.classList.toggle("active", key === snap.mode);
    }

    const isManual = snap.mode === "manual";
    this.intensityPanel.classList.toggle("hidden", isManual);
    this.manualPanel.classList.toggle("hidden", !isManual);

    this.intensitySlider.value = String(Math.round(snap.power * 100));
    this.intensityValue.textContent = `${Math.round(snap.power * 100)}%`;
    this.pulseSlider.value = String(snap.pulseDurationMs);
    this.pulseValue.textContent = `${snap.pulseDurationMs} ms`;

    this.testPadDot.style.left = `${snap.xy.x * 100}%`;
    this.testPadDot.style.top = `${(1 - snap.xy.y) * 100}%`;

    let modeLabel = snap.mode.toUpperCase();
    if (snap.mode === "auto" && snap.autoPattern) {
      modeLabel = `AUTO · ${snap.autoPattern.toUpperCase()}`;
    }
    if (snap.paused) {
      modeLabel = `${modeLabel} · PAUSED`;
    }
    this.liveMode.textContent = modeLabel;
    this.livePower.textContent = `${Math.round(snap.power * 100)}%`;
  }

  private wireTestPad(): void {
    let dragging = false;

    const applyPoint = (clientX: number, clientY: number) => {
      const rect = this.testPad.getBoundingClientRect();
      const x = clamp01((clientX - rect.left) / rect.width);
      const y = clamp01(1 - (clientY - rect.top) / rect.height);
      this.testPadDot.style.left = `${x * 100}%`;
      this.testPadDot.style.top = `${(1 - y) * 100}%`;
      if (
        this.selectedMode === "manual" &&
        !this.peerLocked &&
        !this.options.isPeerConnected()
      ) {
        this.emit({ type: "xy", x, y });
      }
    };

    this.testPad.addEventListener("pointerdown", (e) => {
      if (this.selectedMode !== "manual") {
        return;
      }
      dragging = true;
      this.testPad.setPointerCapture(e.pointerId);
      applyPoint(e.clientX, e.clientY);
    });

    this.testPad.addEventListener("pointermove", (e) => {
      if (!dragging) {
        return;
      }
      applyPoint(e.clientX, e.clientY);
    });

    this.testPad.addEventListener("pointerup", () => {
      dragging = false;
    });

    this.testPad.addEventListener("pointercancel", () => {
      dragging = false;
    });
  }
}

function clamp01(value: number): number {
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}
