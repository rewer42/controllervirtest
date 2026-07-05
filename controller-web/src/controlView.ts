import {
  HAPTIC_MODES,
  MANUAL_PULSE_MAX_MS,
  MANUAL_PULSE_MIN_MS,
  mapManualIntensity,
  mapManualIntervalMs,
  type HapticMode,
} from "@haptic/shared";
import type { ConnectionState } from "./socketService.js";
import { socketService } from "./socketService.js";
import { XYPad } from "./xyPad.js";

function usesIntensitySlider(mode: HapticMode): boolean {
  return mode !== "manual";
}

export class ControlView {
  private mode: HapticMode = "wave";
  private intensity = 0.5;
  private pulseMs = 100;
  private manualX = 0.5;
  private manualPower = 0.5;
  private outputOn = true;
  private peerOnline = false;
  private connectionState: ConnectionState = "disconnected";

  private readonly modeButtons = new Map<HapticMode, HTMLButtonElement>();
  private readonly intensityPanel: HTMLElement;
  private readonly manualPanel: HTMLElement;
  private readonly intensitySlider: HTMLInputElement;
  private readonly intensityValue: HTMLElement;
  private readonly pulseSlider: HTMLInputElement;
  private readonly pulseValue: HTMLElement;
  private readonly livePower: HTMLElement;
  private readonly statusLabel: HTMLElement;
  private readonly roomLabel: HTMLElement;
  private readonly outputBtn: HTMLButtonElement;

  constructor(root: HTMLElement) {
    this.roomLabel = root.querySelector("#room-label")!;
    this.statusLabel = root.querySelector("#status-label")!;
    this.livePower = root.querySelector("#live-power")!;
    this.intensityPanel = root.querySelector("#intensity-panel")!;
    this.manualPanel = root.querySelector("#manual-panel")!;
    this.intensitySlider = root.querySelector("#intensity-slider")!;
    this.intensityValue = root.querySelector("#intensity-value")!;
    this.pulseSlider = root.querySelector("#pulse-slider")!;
    this.pulseValue = root.querySelector("#pulse-value")!;
    this.outputBtn = root.querySelector("#output-btn")!;

    const modeRow = root.querySelector("#mode-buttons")!;
    for (const item of HAPTIC_MODES) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "mode-btn";
      button.textContent = item.toUpperCase();
      button.addEventListener("click", () => this.selectMode(item));
      modeRow.appendChild(button);
      this.modeButtons.set(item, button);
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

    new XYPad({
      pad: root.querySelector("#xy-pad")!,
      dot: root.querySelector("#xy-pad-dot")!,
      onChange: (point) => {
        this.manualX = point.x;
        this.manualPower = point.y;
        this.updateLivePower();
        if (!this.outputOn) {
          return;
        }
        socketService.send({ type: "xy", x: point.x, y: point.y });
      },
    });

    root.querySelector("#disconnect-btn")!.addEventListener("click", () => {
      socketService.disconnect();
    });

    this.selectMode("wave", true);
    this.updateUi();
  }

  setRoomCode(code: string): void {
    this.roomLabel.textContent = `Room ${code}`;
  }

  setConnectionState(state: ConnectionState): void {
    this.connectionState = state;
    this.updateStatus();
    if (state === "connected") {
      this.syncRemoteState();
    }
  }

  setPeerOnline(online: boolean): void {
    this.peerOnline = online;
    this.updateStatus();
    if (online) {
      this.syncRemoteState();
    }
  }

  private selectMode(next: HapticMode, localOnly = false): void {
    this.mode = next;
    for (const [key, button] of this.modeButtons) {
      button.classList.toggle("active", key === next);
    }

    const isManual = next === "manual";
    this.intensityPanel.classList.toggle("hidden", isManual);
    this.manualPanel.classList.toggle("hidden", !isManual);

    if (!localOnly) {
      socketService.send({ type: "mode", value: next });
      if (usesIntensitySlider(next)) {
        socketService.send({ type: "intensity", value: this.intensity });
      } else {
        socketService.send({
          type: "pulseDuration",
          value: Math.round(this.pulseMs),
        });
        socketService.send({ type: "xy", x: this.manualX, y: this.manualPower });
        socketService.flushPending();
      }
    }

    this.updateLivePower();
  }

  private onIntensityInput(): void {
    this.intensity = Number(this.intensitySlider.value) / 100;
    this.intensityValue.textContent = `${Math.round(this.intensity * 100)}%`;
    this.updateLivePower();
    if (!this.outputOn) {
      return;
    }
    socketService.send({ type: "intensity", value: this.intensity });
  }

  private onPulseInput(): void {
    this.pulseMs = Number(this.pulseSlider.value);
    this.pulseValue.textContent = `${Math.round(this.pulseMs)} ms`;
    if (!this.outputOn) {
      return;
    }
    socketService.send({ type: "pulseDuration", value: Math.round(this.pulseMs) });
  }

  private toggleOutput(): void {
    const next = !this.outputOn;
    this.outputOn = next;
    socketService.send({ type: "pause", value: !next });
    if (next) {
      this.resendCurrentControl();
    }
    this.outputBtn.textContent = next ? "Output: ON" : "Output: OFF";
    this.outputBtn.classList.toggle("active", next);
  }

  private resendCurrentControl(): void {
    socketService.send({ type: "mode", value: this.mode });
    if (usesIntensitySlider(this.mode)) {
      socketService.send({ type: "intensity", value: this.intensity });
    } else {
      socketService.send({
        type: "pulseDuration",
        value: Math.round(this.pulseMs),
      });
      socketService.send({ type: "xy", x: this.manualX, y: this.manualPower });
      socketService.flushPending();
    }
  }

  private syncRemoteState(): void {
    socketService.send({ type: "pause", value: !this.outputOn });
    this.resendCurrentControl();
  }

  private updateStatus(): void {
    const label =
      this.connectionState === "reconnecting"
        ? "Reconnecting…"
        : this.connectionState === "connected"
          ? this.peerOnline
            ? "Receiver online"
            : "Receiver offline — check receiver app"
          : this.connectionState;

    this.statusLabel.textContent = label;
    this.statusLabel.classList.toggle(
      "status-warn",
      this.connectionState !== "connected" ||
        (this.connectionState === "connected" && !this.peerOnline),
    );
  }

  private updateLivePower(): void {
    const powerPercent = Math.round(
      (usesIntensitySlider(this.mode)
        ? this.intensity
        : mapManualIntensity(this.manualPower)) * 100,
    );

    if (usesIntensitySlider(this.mode)) {
      this.livePower.textContent = `Power: ${powerPercent}%`;
    } else {
      const intervalMs = Math.round(mapManualIntervalMs(this.manualX));
      this.livePower.textContent = `Power: ${powerPercent}% · Interval: ${intervalMs} ms`;
    }
  }

  private updateUi(): void {
    this.updateStatus();
    this.updateLivePower();
  }
}
