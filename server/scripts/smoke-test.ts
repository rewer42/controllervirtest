import { io as ioClient, type Socket } from "socket.io-client";

const URL = process.env.SERVER_URL ?? "http://localhost:3001";

function waitForServerEvent(
  socket: Socket,
  type: string,
  timeoutMs = 5000,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off("server", onServer);
      reject(new Error(`Timeout waiting for server event: ${type}`));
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
        resolve(payload);
      }
    }

    socket.on("server", onServer);
  });
}

async function main(): Promise<void> {
  const receiver = ioClient(URL, { transports: ["websocket"] });
  const mobile = ioClient(URL, { transports: ["websocket"] });

  const connect = (socket: Socket, label: string) =>
    new Promise<void>((resolve, reject) => {
      socket.once("connect", () => resolve());
      socket.once("connect_error", (err) =>
        reject(new Error(`${label} connect failed: ${err.message}`)),
      );
    });

  await Promise.all([connect(receiver, "receiver"), connect(mobile, "mobile")]);

  receiver.emit("message", { type: "pair", code: "", role: "receiver" });
  const paired = (await waitForServerEvent(receiver, "paired")) as {
    type: string;
    code: string;
  };
  const code = paired.code;
  console.log(`[smoke] room code: ${code}`);

  mobile.emit("message", { type: "join", code, role: "mobile" });
  await waitForServerEvent(mobile, "paired");

  const relayed = new Promise<unknown>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Relay timeout")), 5000);
    receiver.once("message", (msg) => {
      clearTimeout(timer);
      resolve(msg);
    });
  });

  mobile.emit("message", { type: "xy", x: 0.5, y: 0.25 });
  const payload = await relayed;
  console.log("[smoke] relayed payload:", payload);

  if (
    typeof payload !== "object" ||
    payload === null ||
    (payload as { type?: string }).type !== "xy"
  ) {
    throw new Error("Unexpected relay payload");
  }

  receiver.disconnect();
  mobile.disconnect();
  console.log("[smoke] OK");
}

main().catch((err) => {
  console.error("[smoke] FAILED:", err);
  process.exit(1);
});
