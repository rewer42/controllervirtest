import { useMemo, useRef } from "react";
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from "react-native";

type SliderProps = {
  label: string;
  min: number;
  max: number;
  value: number;
  formatValue: (value: number) => string;
  onChange: (value: number) => void;
};

export function Slider({
  label,
  min,
  max,
  value,
  formatValue,
  onChange,
}: SliderProps) {
  const trackRef = useRef({ width: 0 });
  const startXRef = useRef(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const { width } = trackRef.current;
          if (width <= 0) {
            return;
          }
          const localX = evt.nativeEvent.locationX;
          startXRef.current = localX;
          emitFromX(localX);
        },
        onPanResponderMove: (_evt, gestureState) => {
          const { width } = trackRef.current;
          if (width <= 0) {
            return;
          }
          emitFromX(clampLocal(startXRef.current + gestureState.dx, width));
        },
      }),
    [min, max],
  );

  function emitFromX(localX: number) {
    const { width } = trackRef.current;
    if (width <= 0) {
      return;
    }
    const ratio = clampLocal(localX, width) / width;
    const next = min + ratio * (max - min);
    onChangeRef.current(next);
  }

  function onLayout(event: LayoutChangeEvent) {
    const { width } = event.nativeEvent.layout;
    trackRef.current = { width };
  }

  const ratio = (value - min) / (max - min);

  return (
    <View style={styles.block}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{formatValue(value)}</Text>
      </View>
      <View
        style={styles.track}
        onLayout={onLayout}
        {...panResponder.panHandlers}
      >
        <View style={[styles.fill, { width: `${ratio * 100}%` }]} />
        <View style={[styles.thumb, { left: `${ratio * 100}%` }]} />
      </View>
    </View>
  );
}

function clampLocal(value: number, max: number): number {
  if (value < 0) {
    return 0;
  }
  if (value > max) {
    return max;
  }
  return value;
}

const styles = StyleSheet.create({
  block: {
    gap: 8,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  label: {
    color: "#8b949e",
    fontSize: 13,
  },
  value: {
    color: "#e6edf3",
    fontSize: 13,
    fontWeight: "600",
  },
  track: {
    height: 36,
    borderRadius: 10,
    backgroundColor: "#161b22",
    borderWidth: 1,
    borderColor: "#30363d",
    justifyContent: "center",
    overflow: "hidden",
  },
  fill: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: "#1f6feb55",
  },
  thumb: {
    position: "absolute",
    width: 18,
    height: 18,
    marginLeft: -9,
    borderRadius: 9,
    backgroundColor: "#58a6ff",
    top: "50%",
    marginTop: -9,
  },
});
