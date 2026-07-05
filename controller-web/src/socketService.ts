import {
  DEFAULT_SERVER_PORT,
  XY_THROTTLE_MS,
  humanizeServerError,
  isControlMessage,
  type ControlMessage,
  type Message,
  type Role,
  type ServerEvent,
} from "@haptic/shared";
import { io, type Socket } from "socket.io-client";

export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

type StateListener = (state: ConnectionState) => void;
type ErrorListener = (message: string) => void;
type PeerListener = (peerConnected: boolean, role: Role | null) => void;

export class SocketService {
  private socket: Socket | null = null;
  private state: ConnectionState = "disconnected";
  private peerConnected = false;
  private lastSendAt = 0;
  private pendingXy: { x: number; y: number } | null = null;
  private xyTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalDisconnect = false;

  private readonly stateListeners = new Set<StateListener>();
  private readonly errorListeners = new Set<ErrorListener>();
  private readonly peerListeners = new Set<PeerListener>();

  getState(): ConnectionState {
    return this.state;
  }

  isPeerConnected(): boolean {
    return this.peerConnected;
  }

  onStateChange(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.state);
    return () => this.stateListeners.delete(listener);
  }

  onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  onPeerChange(listener: PeerListener): () => void {
    this.peerListeners.add(listener);
    listener(this.peerConnected, null);
    return () => this.peerListeners.delete(listener);
  }

  connect(serverUrl: string, pairingCode: string): void {
    this.intentionalDisconnect = false;
    this.disconnect(false);

    const code = pairingCode.trim().toUpperCase();
    if (!code) {
      this.emitError("Pairing code is required");
      return;
    }

    this.setState("connecting");
    this.openSocket(serverUrl.trim(), code);
  }

  disconnect(_clearCredentials = true): void {
    this.intentionalDisconnect = true;

    if (this.xyTimer) {
      clearTimeout(this.xyTimer);
      this.xyTimer = null;
    }
    this.pendingXy = null;

    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.io.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    this.setPeerConnected(false, null);
    this.setState("disconnected");
  }

  send(message: ControlMessage): void {
    if (!this.socket || this.state !== "connected") {
      return;
    }

    if (message.type === "xy") {
      this.queueXy(message.x, message.y, false);
      return;
    }

    this.socket.emit("message", message);
  }

  flushPending(): void {
    if (this.xyTimer) {
      clearTimeout(this.xyTimer);
      this.xyTimer = null;
    }
    this.flushXy();
  }

  private openSocket(serverUrl: string, code: string): void {
    const socket = io(serverUrl, {
      transports: ["websocket"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    });

    this.socket = socket;

    const rejoin = () => {
      const message: Message = {
        type: "join",
        code,
        role: "mobile",
      };
      socket.emit("message", message);
    };

    socket.on("connect", () => {
      rejoin();
    });

    socket.io.on("reconnect_attempt", () => {
      if (!this.intentionalDisconnect) {
        this.setState("reconnecting");
      }
    });

    socket.io.on("reconnect", () => {
      if (!this.intentionalDisconnect) {
        this.setState("connecting");
      }
    });

    socket.on("server", (event: ServerEvent) => {
      if (event.type === "paired") {
        this.setState("connected");
        if (event.peerConnected) {
          this.setPeerConnected(true, "receiver");
        }
      } else if (event.type === "peer-joined") {
        this.setPeerConnected(true, "receiver");
      } else if (event.type === "error") {
        this.emitError(humanizeServerError(event.message));
        if (event.message === "role-taken" || event.message === "Unknown room") {
          this.setState("disconnected");
        }
      } else if (event.type === "peer-disconnected") {
        this.setPeerConnected(false, event.role);
      }
    });

    socket.on("disconnect", () => {
      if (this.intentionalDisconnect) {
        this.setState("disconnected");
        return;
      }
      if (socket.active) {
        this.setState("reconnecting");
      } else {
        this.setState("disconnected");
      }
    });

    socket.on("connect_error", (err) => {
      if (!this.intentionalDisconnect) {
        this.setState("reconnecting");
      }
      this.emitError(err.message);
    });
  }

  private queueXy(x: number, y: number, throttle = true): void {
    this.pendingXy = { x, y };
    const now = Date.now();
    const elapsed = now - this.lastSendAt;

    if (!throttle || elapsed >= XY_THROTTLE_MS) {
      this.flushXy();
      return;
    }

    if (!this.xyTimer) {
      this.xyTimer = setTimeout(() => {
        this.xyTimer = null;
        this.flushXy();
      }, XY_THROTTLE_MS - elapsed);
    }
  }

  private flushXy(): void {
    if (!this.socket || !this.pendingXy || this.state !== "connected") {
      return;
    }

    const payload: ControlMessage = {
      type: "xy",
      x: this.pendingXy.x,
      y: this.pendingXy.y,
    };

    if (isControlMessage(payload)) {
      this.socket.emit("message", payload);
      this.lastSendAt = Date.now();
    }
  }

  private setState(state: ConnectionState): void {
    this.state = state;
    for (const listener of this.stateListeners) {
      listener(state);
    }
  }

  private setPeerConnected(connected: boolean, role: Role | null): void {
    this.peerConnected = connected;
    for (const listener of this.peerListeners) {
      listener(connected, role);
    }
  }

  private emitError(message: string): void {
    for (const listener of this.errorListeners) {
      listener(message);
    }
  }
}

export const socketService = new SocketService();

export function defaultServerUrl(): string {
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) {
    return fromEnv;
  }
  const { protocol, hostname } = window.location;
  const scheme = protocol === "https:" ? "https" : "http";
  return `${scheme}://${hostname}:${DEFAULT_SERVER_PORT}`;
}

export function bindPairCodeInput(input: HTMLInputElement): void {
  input.addEventListener("input", () => {
    input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, "");
  });
}
