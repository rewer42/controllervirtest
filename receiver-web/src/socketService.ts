import {
  DEFAULT_SERVER_PORT,
  isMessage,
  type ControlMessage,
  type Message,
  type Role,
  type ServerEvent,
} from "@haptic/shared";
import { io, type Socket } from "socket.io-client";
import type { StateMachine } from "./stateMachine.js";

export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting";

type StateListener = (
  state: ConnectionState,
  roomCode: string | null,
) => void;

type PeerListener = (peerConnected: boolean, role: Role | null) => void;
type ErrorListener = (message: string) => void;

export class SocketService {
  private socket: Socket | null = null;
  private state: ConnectionState = "disconnected";
  private roomCode: string | null = null;
  private peerConnected = false;
  private readonly listeners = new Set<StateListener>();
  private readonly peerListeners = new Set<PeerListener>();
  private readonly errorListeners = new Set<ErrorListener>();
  private reconnectAttempt = 0;
  private lastOptions: { url: string; code: string } | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private intentionalDisconnect = false;

  constructor(private readonly stateMachine: StateMachine) {}

  getState(): ConnectionState {
    return this.state;
  }

  getRoomCode(): string | null {
    return this.roomCode;
  }

  isPeerConnected(): boolean {
    return this.peerConnected;
  }

  onStateChange(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state, this.roomCode);
    return () => this.listeners.delete(listener);
  }

  onPeerChange(listener: PeerListener): () => void {
    this.peerListeners.add(listener);
    listener(this.peerConnected, null);
    return () => this.peerListeners.delete(listener);
  }

  onError(listener: ErrorListener): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  connect(url: string, pairingCode = ""): void {
    this.intentionalDisconnect = false;
    this.disconnect(false);
    this.lastOptions = { url, code: pairingCode };
    this.reconnectAttempt = 0;
    this.openSocket(url, pairingCode);
  }

  disconnect(clearOptions = true): void {
    this.intentionalDisconnect = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.io.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    if (clearOptions) {
      this.lastOptions = null;
    }
    this.setPeerConnected(false, null);
    this.setState("disconnected", null);
  }

  private openSocket(url: string, pairingCode: string): void {
    this.setState("connecting", this.roomCode);

    const socket = io(url, {
      transports: ["websocket"],
      reconnection: false,
    });
    this.socket = socket;

    socket.on("connect", () => {
      this.reconnectAttempt = 0;
      const code = this.roomCode ?? pairingCode;
      const message: Message = code
        ? { type: "join", code: code.toUpperCase(), role: "receiver" }
        : { type: "pair", code: "", role: "receiver" };
      socket.emit("message", message);
    });

    socket.on("server", (event: ServerEvent) => {
      this.handleServerEvent(event);
    });

    socket.on("message", (payload: unknown) => {
      if (
        isMessage(payload) &&
        payload.type !== "pair" &&
        payload.type !== "join"
      ) {
        this.setPeerConnected(true, "mobile");
        this.stateMachine.applyMessage(payload as ControlMessage);
      }
    });

    socket.on("disconnect", () => {
      if (this.intentionalDisconnect) {
        return;
      }
      this.setState("reconnecting", this.roomCode);
      this.scheduleReconnect();
    });

    socket.on("connect_error", () => {
      if (this.intentionalDisconnect) {
        return;
      }
      this.setState("reconnecting", this.roomCode);
      this.scheduleReconnect();
    });
  }

  private handleServerEvent(event: ServerEvent): void {
    switch (event.type) {
      case "paired":
        this.roomCode = event.code;
        if (this.lastOptions) {
          this.lastOptions = { ...this.lastOptions, code: event.code };
        }
        pairCodeInputSync(event.code);
        this.setState("connected", event.code);
        if (event.peerConnected) {
          this.setPeerConnected(true, "mobile");
        }
        break;
      case "peer-joined":
        this.setPeerConnected(true, "mobile");
        break;
      case "error":
        this.emitError(event.message);
        if (
          event.message === "role-taken" ||
          event.message === "Unknown room"
        ) {
          this.setState("disconnected", this.roomCode);
          this.lastOptions = null;
        } else {
          this.setState("reconnecting", this.roomCode);
          this.scheduleReconnect();
        }
        break;
      case "peer-disconnected":
        this.setPeerConnected(false, event.role);
        break;
      case "rate-limited":
        break;
      default:
        break;
    }
  }

  private scheduleReconnect(): void {
    if (!this.lastOptions || this.reconnectTimer || this.intentionalDisconnect) {
      return;
    }

    const delay = Math.min(30_000, 1000 * 2 ** this.reconnectAttempt);
    this.reconnectAttempt += 1;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (this.lastOptions && !this.intentionalDisconnect) {
        if (this.socket) {
          this.socket.removeAllListeners();
          this.socket.disconnect();
        }
        this.openSocket(this.lastOptions.url, this.lastOptions.code);
      }
    }, delay);
  }

  private setState(state: ConnectionState, roomCode: string | null): void {
    this.state = state;
    this.roomCode = roomCode;
    for (const listener of this.listeners) {
      listener(state, roomCode);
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

/** Optional DOM sync when pairing code is assigned by server. */
let pairCodeInputSync: (code: string) => void = () => {};

export function bindPairCodeInput(input: HTMLInputElement): void {
  pairCodeInputSync = (code) => {
    input.value = code;
  };
}

export function defaultServerUrl(): string {
  const fromEnv = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (fromEnv) {
    return fromEnv;
  }
  const { protocol, hostname } = window.location;
  const scheme = protocol === "https:" ? "https" : "http";
  return `${scheme}://${hostname}:${DEFAULT_SERVER_PORT}`;
}
