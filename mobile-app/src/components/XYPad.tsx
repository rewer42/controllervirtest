import { clamp01 } from "@haptic/shared";
import { useMemo, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  PanResponder,
  StyleSheet,
  View,
} from "react-native";

const EMA_ALPHA = 0.45;

export type XYPoint = {
  x: number;
  y: number;
};

type XYPadProps = {
  onChange: (point: XYPoint) => void;
};

export function XYPad({ onChange }: XYPadProps) {
  const [dot, setDot] = useState({ x: 0.5, y: 0.5 });
  const layoutRef = useRef({ width: 0, height: 0 });
  const touchOriginRef = useRef({ x: 0, y: 0 });
  const smoothRef = useRef({ x: 0.5, y: 0.5 });
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const { width, height } = layoutRef.current;
          if (width <= 0 || height <= 0) {
            return;
          }
          const localX = evt.nativeEvent.locationX;
          const localY = evt.nativeEvent.locationY;
          touchOriginRef.current = { x: localX, y: localY };
          applyTouch(localX, localY);
        },
        onPanResponderMove: (_evt, gestureState) => {
          const { width, height } = layoutRef.current;
          if (width <= 0 || height <= 0) {
            return;
          }
          const localX = clampLocal(
            touchOriginRef.current.x + gestureState.dx,
            width,
          );
          const localY = clampLocal(
            touchOriginRef.current.y + gestureState.dy,
            height,
          );
          applyTouch(localX, localY);
        },
      }),
    [],
  );

  function applyTouch(localX: number, localY: number) {
    const { width, height } = layoutRef.current;
    const rawX = clamp01(localX / width);
    const rawY = clamp01(1 - localY / height);

    const smooth = smoothRef.current;
    smooth.x += (rawX - smooth.x) * EMA_ALPHA;
    smooth.y += (rawY - smooth.y) * EMA_ALPHA;

    setDot({ x: smooth.x, y: smooth.y });
    onChangeRef.current({ x: smooth.x, y: smooth.y });
  }

  function onLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    layoutRef.current = { width, height };
  }

  return (
    <View
      style={styles.pad}
      onLayout={onLayout}
      {...panResponder.panHandlers}
    >
      <View
        style={[
          styles.dot,
          {
            left: `${dot.x * 100}%`,
            top: `${(1 - dot.y) * 100}%`,
          },
        ]}
      />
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
  pad: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#30363d",
    backgroundColor: "#161b22",
    overflow: "hidden",
  },
  dot: {
    position: "absolute",
    width: 22,
    height: 22,
    marginLeft: -11,
    marginTop: -11,
    borderRadius: 11,
    backgroundColor: "#58a6ff",
  },
});
