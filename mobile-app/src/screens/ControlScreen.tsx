import {
  HAPTIC_MODES,
  MANUAL_PULSE_MAX_MS,
  MANUAL_PULSE_MIN_MS,
  mapManualIntensity,
  mapManualIntervalMs,
  type HapticMode,
} from "@haptic/shared";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Slider } from "../components/Slider";
import { XYPad } from "../components/XYPad";
import type { RootStackParamList } from "../navigation";
import {
  type ConnectionState,
  socketService,
} from "../services/socketService";
import { tapFeedback } from "../utils/haptics";

type Props = NativeStackScreenProps<RootStackParamList, "Control">;

function usesIntensitySlider(mode: HapticMode): boolean {
  return mode !== "manual";
}

export function ControlScreen({ route }: Props) {
  const [mode, setMode] = useState<HapticMode>("wave");
  const [intensity, setIntensity] = useState(0.5);
  const [pulseMs, setPulseMs] = useState(100);
  const [manualX, setManualX] = useState(0.5);
  const [manualPower, setManualPower] = useState(0.5);
  const [outputOn, setOutputOn] = useState(true);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("disconnected");
  const [peerOnline, setPeerOnline] = useState(false);

  const intensityRef = useRef(intensity);
  const modeRef = useRef(mode);
  const pulseMsRef = useRef(pulseMs);
  const manualXRef = useRef(manualX);
  const manualPowerRef = useRef(manualPower);
  intensityRef.current = intensity;
  modeRef.current = mode;
  pulseMsRef.current = pulseMs;
  manualXRef.current = manualX;
  manualPowerRef.current = manualPower;

  const outputOnRef = useRef(outputOn);
  outputOnRef.current = outputOn;

  function resendCurrentControl(): void {
    const currentMode = modeRef.current;
    socketService.send({ type: "mode", value: currentMode });
    if (usesIntensitySlider(currentMode)) {
      socketService.send({ type: "intensity", value: intensityRef.current });
    } else {
      socketService.send({
        type: "pulseDuration",
        value: Math.round(pulseMsRef.current),
      });
      socketService.send({
        type: "xy",
        x: manualXRef.current,
        y: manualPowerRef.current,
      });
      socketService.flushPending();
    }
  }

  function syncRemoteState(): void {
    socketService.send({ type: "pause", value: !outputOnRef.current });
    resendCurrentControl();
  }

  useEffect(() => {
    const unsubState = socketService.onConnected((state) => {
      setConnectionState(state);
      if (state === "connected") {
        syncRemoteState();
      }
    });
    const unsubPeer = socketService.onPeerChange((connected) => {
      setPeerOnline(connected);
      if (connected) {
        syncRemoteState();
      }
    });
    return () => {
      unsubState();
      unsubPeer();
    };
  }, []);

  function selectMode(next: HapticMode) {
    tapFeedback();
    setMode(next);
    socketService.send({ type: "mode", value: next });
    if (usesIntensitySlider(next)) {
      socketService.send({ type: "intensity", value: intensityRef.current });
    } else {
      socketService.send({
        type: "pulseDuration",
        value: Math.round(pulseMsRef.current),
      });
      socketService.send({
        type: "xy",
        x: manualXRef.current,
        y: manualPowerRef.current,
      });
      socketService.flushPending();
    }
  }

  const onIntensityChange = useCallback((value: number) => {
    const next = Math.max(0, Math.min(1, value));
    setIntensity(next);
    if (!outputOnRef.current) {
      return;
    }
    socketService.send({ type: "intensity", value: next });
  }, []);

  const onPulseChange = useCallback((value: number) => {
    const next = Math.round(value);
    setPulseMs(next);
    if (!outputOnRef.current) {
      return;
    }
    socketService.send({ type: "pulseDuration", value: next });
  }, []);

  function toggleOutput() {
    tapFeedback();
    const next = !outputOnRef.current;
    setOutputOn(next);
    socketService.send({ type: "pause", value: !next });
    if (next) {
      resendCurrentControl();
    }
  }

  const statusLabel =
    connectionState === "reconnecting"
      ? "Reconnecting…"
      : connectionState === "connected"
        ? peerOnline
          ? "Receiver online"
          : "Receiver offline — check receiver app"
        : connectionState;

  const powerPercent = Math.round(
    (usesIntensitySlider(mode)
      ? intensity
      : mapManualIntensity(manualPower)) * 100,
  );
  const manualIntervalMs = Math.round(mapManualIntervalMs(manualX));

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.room}>Room {route.params.code}</Text>
      <Text
        style={[
          styles.status,
          connectionState !== "connected" && styles.statusWarn,
          connectionState === "connected" && !peerOnline && styles.statusWarn,
        ]}
      >
        {statusLabel}
      </Text>

      <Text style={styles.livePower}>
        {usesIntensitySlider(mode)
          ? `Power: ${powerPercent}%`
          : `Power: ${powerPercent}% · Interval: ${manualIntervalMs} ms`}
      </Text>

      <Pressable
        style={[styles.outputBtn, outputOn && styles.outputBtnOn]}
        onPress={toggleOutput}
      >
        <Text style={styles.outputBtnText}>
          {outputOn ? "Output: ON" : "Output: OFF"}
        </Text>
      </Pressable>

      <View style={styles.modeGrid}>
        {HAPTIC_MODES.map((item) => (
          <Pressable
            key={item}
            style={[styles.modeChip, mode === item && styles.modeChipActive]}
            onPress={() => selectMode(item)}
          >
            <Text style={styles.modeText}>{item.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>

      {usesIntensitySlider(mode) ? (
        <Slider
          label="Intensity"
          min={0}
          max={1}
          value={intensity}
          formatValue={(v) => `${Math.round(v * 100)}%`}
          onChange={onIntensityChange}
        />
      ) : (
        <View style={styles.manualBlock}>
          <Slider
            label="Pulse length"
            min={MANUAL_PULSE_MIN_MS}
            max={MANUAL_PULSE_MAX_MS}
            value={pulseMs}
            formatValue={(v) => `${Math.round(v)} ms`}
            onChange={onPulseChange}
          />
          <Text style={styles.hint}>
            Y: 60% power at 30% height · X: ~1s pause in right 70%
          </Text>
          <XYPad
            onChange={(point) => {
              setManualX(point.x);
              setManualPower(point.y);
              if (!outputOnRef.current) {
                return;
              }
              socketService.send({ type: "xy", x: point.x, y: point.y });
            }}
          />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: "#0d1117",
    padding: 16,
    gap: 16,
  },
  room: {
    color: "#8b949e",
    fontSize: 14,
    textAlign: "center",
  },
  status: {
    color: "#3fb950",
    fontSize: 13,
    textAlign: "center",
    fontWeight: "600",
  },
  statusWarn: {
    color: "#d29922",
  },
  livePower: {
    color: "#8b949e",
    fontSize: 14,
    textAlign: "center",
  },
  outputBtn: {
    backgroundColor: "#21262d",
    borderColor: "#30363d",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: "center",
  },
  outputBtnOn: {
    backgroundColor: "#238636",
    borderColor: "#238636",
  },
  outputBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 15,
  },
  modeGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  modeChip: {
    width: "31%",
    flexGrow: 1,
    backgroundColor: "#161b22",
    borderColor: "#30363d",
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: "center",
  },
  modeChipActive: {
    backgroundColor: "#1f6feb",
    borderColor: "#1f6feb",
  },
  modeText: {
    color: "#e6edf3",
    fontWeight: "600",
    fontSize: 11,
  },
  manualBlock: {
    gap: 12,
  },
  hint: {
    color: "#6e7681",
    fontSize: 12,
    textAlign: "center",
  },
});
