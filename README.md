# HAPTIC SYSTEM

Distributed real-time haptic control: mobile controller → VPS relay → browser receiver.

## Structure

```
haptic-system/
  shared/         @haptic/shared — protocol, constants, validation
  server/         Node.js + socket.io relay (Phase 1)
  receiver-web/   Browser haptic engine (Phase 2)
  mobile-app/     React Native controller (Phase 3)
```

## Prerequisites

- Node.js 18+

## Setup

```bash
cd haptic-system
npm install
npm run build
```

## Integration test (Phase 4)

With server running:

```bash
npm run test:e2e
```

Covers: relay, STOP latency (<50ms), rate limit, receiver reconnect, room isolation.

## Manual E2E

**Scenario A — PC receiver + gamepad:**
1. `npm run start:server`
2. `npm run dev:receiver` → Connect → copy code
3. `npm run dev:mobile` → enter code → XY pad → gamepad vibrates

**Scenario B — phone receiver (no PC):**
1. Server on VPS
2. Receiver in phone browser → pair → code
3. Mobile app on second phone → join → phone-A vibrates

| Package | Status | Run |
|---------|--------|-----|
| `@haptic/shared` | Phase 0 | `npm run build -w @haptic/shared` |
| `@haptic/server` | Phase 1 | `npm run dev -w @haptic/server` |
| `@haptic/receiver-web` | Phase 2 | `npm run dev -w @haptic/receiver-web` |
| `@haptic/mobile-app` | Phase 3 | `npm run start -w @haptic/mobile-app` |
