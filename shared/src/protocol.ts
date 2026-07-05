/** Client roles in a pairing room. */

export type Role = "mobile" | "receiver";



/** Pattern generators used by pattern modes and auto rotation. */

export type PatternMode = "wave" | "pulse" | "buzz" | "chaos";



/** All user-selectable control modes (6 total). */

export type HapticMode = PatternMode | "auto" | "manual";



/**

 * Control messages relayed by the server without modification.

 */

export type Message =

  | { type: "pair"; code: string; role: Role }

  | { type: "join"; code: string; role: Role }

  | { type: "mode"; value: HapticMode }

  | { type: "stop" }

  /** `value: true` = remote engine paused (mobile Output OFF). */
  | { type: "pause"; value: boolean }

  | { type: "xy"; x: number; y: number }

  | { type: "intensity"; value: number }

  | { type: "pulseDuration"; value: number };



/** Control messages sent from mobile to receiver via server relay. */

export type ControlMessage = Exclude<Message, { type: "pair" } | { type: "join" }>;



/** Server → client events (not relayed as control payloads). */

export type ServerEvent =

  | { type: "paired"; code: string; peerConnected: boolean }

  | { type: "peer-joined" }

  | { type: "peer-disconnected"; role: Role }

  | { type: "rate-limited" }

  | { type: "error"; message: string };


