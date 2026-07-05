/**
 * End-to-end integration test for HAPTIC SYSTEM.
 * Requires a running server: npm run start:server
 */
import { RATE_LIMIT_MSG_PER_SEC, XY_THROTTLE_MS } from "@haptic/shared";
import { io, type Socket } from "socket.io-client";

const URL = process.env.SERVER_URL ?? "http://localhost:3001";
const STOP_MAX_MS = 50;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

type Client = {
  label: string;
  socket: Socket;
};

function waitForServerEvent(
  socket: Socket,
  type: string,
  timeoutMs = 5000,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("server", onServer);
      reject(new Error(`Timeout waiting for server:${type}`));
    }, timeoutMs);

    function onServer(payload: unknown) {
      if (
        typeof payload === "object" &&
        payload !== null &&
        "type" in payload &&
        (payload as { type: string }).type === type
      ) {
        clearTimeout(timer);
        socket.off("server", onServer);
        resolve(payload as Record<string, unknown>);
      }
    }

    socket.on("server", onServer);
  });
}

function waitForMessage(
  socket: Socket,
  type: string,
  timeoutMs = 5000,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("message", onMessage);
      reject(new Error(`Timeout waiting for message:${type}`));
    }, timeoutMs);

    function onMessage(payload: unknown) {
      if (
        typeof payload === "object" &&
        payload !== null &&
        "type" in payload &&
        (payload as { type: string }).type === type
      ) {
        clearTimeout(timer);
        socket.off("message", onMessage);
        resolve(payload as Record<string, unknown>);
      }
    }

    socket.on("message", onMessage);
  });
}

async function connectClient(label: string, role: "mobile" | "receiver"): Promise<Client> {
  const socket = io(URL, { transports: ["websocket"], reconnection: false });
  await new Promise<void>((resolve, reject) => {
    socket.once("connect", () => resolve());
    socket.once("connect_error", (err) => reject(err));
  });
  return { label, socket };
}

async function pairReceiver(client: Client): Promise<string> {
  client.socket.emit("message", { type: "pair", code: "", role: "receiver" });
  const event = await waitForServerEvent(client.socket, "paired");
  return String(event.code);
}

async function joinMobile(client: Client, code: string): Promise<void> {
  client.socket.emit("message", { type: "join", code, role: "mobile" });
  await waitForServerEvent(client.socket, "paired");
}

async function testRelay(mobile: Client, receiver: Client): Promise<void> {
  const relayed = waitForMessage(receiver.socket, "xy");
  mobile.socket.emit("message", { type: "xy", x: 0.8, y: 0.2 });
  const payload = await relayed;
  if (payload.x !== 0.8 || payload.y !== 0.2) {
    throw new Error("Relay payload mismatch");
  }
  console.log("[e2e] relay xy OK");
}

async function testStopLatency(mobile: Client, receiver: Client): Promise<void> {
  mobile.socket.emit("message", { type: "xy", x: 1, y: 0.5 });
  await waitForMessage(receiver.socket, "xy");

  const started = performance.now();
  const stopped = waitForMessage(receiver.socket, "stop");
  mobile.socket.emit("message", { type: "stop" });
  await stopped;
  const elapsed = performance.now() - started;

  if (elapsed > STOP_MAX_MS) {
    throw new Error(`STOP latency ${elapsed.toFixed(1)}ms > ${STOP_MAX_MS}ms`);
  }
  console.log(`[e2e] STOP latency ${elapsed.toFixed(1)}ms OK`);
}

async function testRoomIsolation(): Promise<void> {
  const r1 = await connectClient("receiver-a", "receiver");
  const r2 = await connectClient("receiver-b", "receiver");
  const m1 = await connectClient("mobile-a", "mobile");
  const m2 = await connectClient("mobile-b", "mobile");

  const code1 = await pairReceiver(r1);
  const code2 = await pairReceiver(r2);
  if (code1 === code2) {
    throw new Error("Expected distinct room codes");
  }

  await joinMobile(m1, code1);
  await joinMobile(m2, code2);

  const leak = waitForMessage(r2.socket, "xy", 800);
  m1.socket.emit("message", { type: "xy", x: 0.1, y: 0.1 });

  let leaked = false;
  try {
    await leak;
    leaked = true;
  } catch {
    leaked = false;
  }

  if (leaked) {
    throw new Error("Cross-room message leak detected");
  }

  const ok = waitForMessage(r1.socket, "xy");
  m1.socket.emit("message", { type: "xy", x: 0.9, y: 0.9 });
  await ok;

  console.log("[e2e] room isolation OK");

  for (const c of [r1, r2, m1, m2]) {
    c.socket.disconnect();
  }
}

async function testReceiverReconnect(
  receiver: Client,
  mobile: Client,
  code: string,
): Promise<void> {
  receiver.socket.disconnect();
  await sleep(200);

  const newSocket = io(URL, { transports: ["websocket"], reconnection: false });
  await new Promise<void>((resolve, reject) => {
    newSocket.once("connect", () => resolve());
    newSocket.once("connect_error", (err) => reject(err));
  });

  newSocket.emit("message", { type: "join", code, role: "receiver" });
  await waitForServerEvent(newSocket, "paired");
  receiver.socket = newSocket;

  await sleep(1100);

  await testRelay(mobile, receiver);
  console.log("[e2e] receiver reconnect OK");
}

async function testThrottleBudget(mobile: Client, receiver: Client): Promise<void> {
  let count = 0;
  const counter = () => {
    count += 1;
  };
  receiver.socket.on("message", counter);

  const burst = 40;
  for (let i = 0; i < burst; i += 1) {
    mobile.socket.emit("message", { type: "xy", x: i / burst, y: 0.5 });
  }

  await new Promise((r) => setTimeout(r, 200));
  receiver.socket.off("message", counter);

  if (count > RATE_LIMIT_MSG_PER_SEC + 5) {
    throw new Error(`Rate limit failed: received ${count} msgs`);
  }
  console.log(
    `[e2e] rate limit OK (${count} msgs, throttle ${XY_THROTTLE_MS}ms, cap ${RATE_LIMIT_MSG_PER_SEC}/s)`,
  );
}

async function main(): Promise<void> {
  console.log(`[e2e] server ${URL}`);

  const receiver = await connectClient("receiver", "receiver");
  const mobile = await connectClient("mobile", "mobile");
  const code = await pairReceiver(receiver);
  console.log(`[e2e] room code ${code}`);
  await joinMobile(mobile, code);

  await testRelay(mobile, receiver);
  await testStopLatency(mobile, receiver);
  await testThrottleBudget(mobile, receiver);
  await sleep(1100);
  await testReceiverReconnect(receiver, mobile, code);
  await testRoomIsolation();

  mobile.socket.disconnect();
  receiver.socket.disconnect();
  console.log("[e2e] ALL PASSED");
}

main().catch((err) => {
  console.error("[e2e] FAILED:", err);
  process.exit(1);
});
