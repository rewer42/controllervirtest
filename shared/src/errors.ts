/** Map raw server error codes to user-facing copy. */
export function humanizeServerError(message: string): string {
  switch (message) {
    case "Unknown room":
      return "Room not found. Check the pairing code on the receiver.";
    case "role-taken":
      return "This role is already connected. Disconnect the other device first.";
    case "Invalid pairing code":
      return "Invalid pairing code. Use 8 characters (A–Z, 0–9).";
    case "Pairing code required for mobile clients":
      return "Enter the pairing code shown on the receiver.";
    case "room-not-found":
      return "Room not found.";
    default:
      return message;
  }
}
