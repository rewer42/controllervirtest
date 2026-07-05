import { PAIRING_CODE_LENGTH } from "@haptic/shared";
import { ControlView } from "./controlView.js";
import {
  bindPairCodeInput,
  defaultServerUrl,
  socketService,
} from "./socketService.js";

const connectSection = document.querySelector<HTMLElement>("#connect-section")!;
const controlSection = document.querySelector<HTMLElement>("#control-section")!;
const serverUrlInput = document.querySelector<HTMLInputElement>("#server-url")!;
const pairCodeInput = document.querySelector<HTMLInputElement>("#pair-code")!;
const connectBtn = document.querySelector<HTMLButtonElement>("#connect-btn")!;
const bannerError = document.querySelector<HTMLElement>("#banner-error")!;

let controlView: ControlView | null = null;
let activeRoomCode = "";

function init(): void {
  serverUrlInput.value = defaultServerUrl();
  bindPairCodeInput(pairCodeInput);

  connectBtn.addEventListener("click", onConnect);

  socketService.onStateChange((state) => {
    const busy = state === "connecting" || state === "reconnecting";
    connectBtn.disabled = busy;
    connectBtn.textContent =
      state === "connecting"
        ? "Connecting…"
        : state === "reconnecting"
          ? "Reconnecting…"
          : "Connect";

    if (state === "connected") {
      showControl();
      controlView?.setConnectionState(state);
      hideError();
    } else if (state === "disconnected") {
      showConnect();
      controlView?.setConnectionState(state);
    } else {
      controlView?.setConnectionState(state);
    }
  });

  socketService.onPeerChange((connected) => {
    controlView?.setPeerOnline(connected);
  });

  socketService.onError((message) => {
    showError(message);
  });
}

function onConnect(): void {
  hideError();
  const url = serverUrlInput.value.trim() || defaultServerUrl();
  const code = pairCodeInput.value.trim().toUpperCase();

  if (code.length !== PAIRING_CODE_LENGTH) {
    showError(`Enter an ${PAIRING_CODE_LENGTH}-character pairing code`);
    return;
  }

  activeRoomCode = code;
  socketService.connect(url, code);
}

function showControl(): void {
  connectSection.classList.add("hidden");
  controlSection.classList.remove("hidden");

  if (!controlView) {
    controlView = new ControlView(controlSection);
  }
  controlView.setRoomCode(activeRoomCode);
}

function showConnect(): void {
  connectSection.classList.remove("hidden");
  controlSection.classList.add("hidden");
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
  console.info("[controller] set VITE_SERVER_URL in .env for a fixed relay URL");
}
