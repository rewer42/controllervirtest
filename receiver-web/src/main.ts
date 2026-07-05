import { DEFAULT_SERVER_PORT, humanizeServerError } from "@haptic/shared";
import { ControlPanel } from "./controlPanel.js";
import { HapticEngine } from "./engine.js";
import { hapticOutput } from "./hapticOutput.js";
import { initGamepadDetection, onGamepadChange } from "./gamepad.js";
import {
  hasAnyHapticOutput,
  isIosSafari,
  isMobileBrowser,
  isVibrationApiAvailable,
} from "./platform.js";
import {
  outputTargetManager,
  type OutputTarget,
} from "./outputTarget.js";
import {
  SocketService,
  bindPairCodeInput,
  defaultServerUrl,
} from "./socketService.js";
import { StateMachine } from "./stateMachine.js";
import { initVisibilityHandlers } from "./visibility.js";

const stateMachine = new StateMachine();
const engine = new HapticEngine(stateMachine);
const socketService = new SocketService(stateMachine);

const serverUrlInput = document.querySelector<HTMLInputElement>("#server-url")!;
const pairCodeInput = document.querySelector<HTMLInputElement>("#pair-code")!;
const connectBtn = document.querySelector<HTMLButtonElement>("#connect-btn")!;
const outputPanel = document.querySelector<HTMLElement>("#output-panel")!;
const outputToggle = document.querySelector<HTMLElement>("#output-toggle")!;
const statusSocket = document.querySelector<HTMLElement>("#status-socket")!;
const statusPeer = document.querySelector<HTMLElement>("#status-peer")!;
const statusRoom = document.querySelector<HTMLElement>("#status-room")!;
const statusOutput = document.querySelector<HTMLElement>("#status-output")!;
const statusGamepad = document.querySelector<HTMLElement>("#status-gamepad")!;
const statusVibrate = document.querySelector<HTMLElement>("#status-vibrate")!;
const statusFps = document.querySelector<HTMLElement>("#status-fps")!;
const meterIntensity = document.querySelector<HTMLElement>("#meter-intensity")!;
const controlPanelRoot = document.querySelector<HTMLElement>("#control-panel")!;
const bannerError = document.querySelector<HTMLElement>("#banner-error")!;
const bannerIos = document.querySelector<HTMLElement>("#banner-ios")!;
const bannerNoOutput = document.querySelector<HTMLElement>("#banner-no-output")!;

const controlPanel = new ControlPanel({
  root: controlPanelRoot,
  stateMachine,
  isPeerConnected: () => socketService.isPeerConnected(),
  onLocalChange: (message) => {
    stateMachine.applyLocalControl(message);
  },
});

function init(): void {
  serverUrlInput.value = defaultServerUrl();
  bindPairCodeInput(pairCodeInput);
  initGamepadDetection();
  initVisibilityHandlers(engine);
  engine.start();

  if (isMobileBrowser()) {
    outputPanel.classList.add("hidden");
    statusOutput.textContent = "phone (mobile receiver)";
  } else {
    outputPanel.classList.remove("hidden");
    wireOutputToggle();
  }

  if (isIosSafari()) {
    bannerIos.classList.remove("hidden");
  }

  connectBtn.addEventListener("click", onConnect);
  socketService.onStateChange(updateConnectionStatus);
  socketService.onPeerChange(updatePeerStatus);
  socketService.onError((msg) => showError(humanizeServerError(msg)));
  outputTargetManager.subscribe(() => updateOutputStatus());
  onGamepadChange((connected) => {
    if (!connected) {
      outputTargetManager.tryAutoFallback();
    }
    updateGamepadStatus();
    updateOutputWarnings();
  });

  window.addEventListener("haptic:disconnect", () => {
    socketService.disconnect();
  });

  updateStaticStatus();
  updateOutputWarnings();
  setInterval(updateMeter, 50);
}

function wireOutputToggle(): void {
  const buttons = outputToggle.querySelectorAll<HTMLButtonElement>("button");
  for (const button of buttons) {
    button.addEventListener("click", () => {
      const target = button.dataset.target as OutputTarget | undefined;
      if (!target) {
        return;
      }
      if (outputTargetManager.setTarget(target)) {
        updateOutputToggle();
        hideError();
      }
    });
  }
  updateOutputToggle();
}

function updateOutputToggle(): void {
  const current = outputTargetManager.getTarget();
  const buttons = outputToggle.querySelectorAll<HTMLButtonElement>("button");
  for (const button of buttons) {
    const target = button.dataset.target as OutputTarget | undefined;
    const available = target ? outputTargetManager.canUse(target) : false;
    button.disabled = !available;
    button.classList.toggle("active", target === current);
  }
}

function onConnect(): void {
  hideError();
  hapticOutput.unlockPhone();
  const url = serverUrlInput.value.trim() || defaultServerUrl();
  const code = pairCodeInput.value.trim().toUpperCase();
  socketService.connect(url, code);
}

function updateConnectionStatus(
  state: string,
  roomCode: string | null,
): void {
  const paused = stateMachine.isPaused();
  statusSocket.textContent = paused ? `${state} (paused)` : state;
  statusRoom.textContent = roomCode ?? "—";
  const busy = state === "connecting" || state === "reconnecting";
  connectBtn.textContent =
    state === "connected"
      ? "Connected"
      : state === "reconnecting"
        ? "Reconnecting…"
        : "Connect";
  connectBtn.disabled = busy || state === "connected";
  if (roomCode) {
    pairCodeInput.value = roomCode;
  }
  if (state === "connected") {
    hideError();
  }
  controlPanel.refresh();
}

function updatePeerStatus(connected: boolean): void {
  statusPeer.textContent = connected ? "mobile online" : "mobile offline";
  controlPanel.setPeerLocked(connected);
  controlPanel.refresh();
  if (!connected && socketService.getState() === "connected") {
    showError("Controller offline. Waiting for mobile to reconnect.");
  } else if (connected) {
    hideError();
  }
}

function updateOutputStatus(): void {
  if (!isMobileBrowser()) {
    statusOutput.textContent = outputTargetManager.getTarget();
    updateOutputToggle();
  }
  updateOutputWarnings();
}

function updateGamepadStatus(): void {
  statusGamepad.textContent = outputTargetManager.canUse("gamepad")
    ? "connected"
    : "not found";
  updateOutputToggle();
}

function updateStaticStatus(): void {
  statusVibrate.textContent = isVibrationApiAvailable()
    ? "available"
    : "unavailable";
  updateGamepadStatus();
  updateOutputStatus();
}

function updateOutputWarnings(): void {
  const canOutput =
    outputTargetManager.canUse(outputTargetManager.getTarget()) ||
    hasAnyHapticOutput();
  bannerNoOutput.classList.toggle("hidden", canOutput);
}

function updateMeter(): void {
  const snap = stateMachine.getSnapshot();
  statusFps.textContent = String(engine.getFps());
  meterIntensity.style.width = `${snap.power * 100}%`;
  controlPanel.refresh();
}

function showError(message: string): void {
  bannerError.textContent = message;
  bannerError.classList.remove("hidden");
}

function hideError(): void {
  bannerError.textContent = "";
  bannerError.classList.add("hidden");
}

init();

if (!import.meta.env.VITE_SERVER_URL) {
  console.info(
    `[receiver] default server URL uses port ${DEFAULT_SERVER_PORT}`,
  );
}
