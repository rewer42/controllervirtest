export type OutputTarget = "gamepad" | "phone";

export function isMobileBrowser(): boolean {
  const ua = navigator.userAgent;
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const touch = navigator.maxTouchPoints > 0;
  return mobileUa && touch;
}

export function isVibrationApiAvailable(): boolean {
  return typeof navigator !== "undefined" && "vibrate" in navigator;
}

export function isGamepadApiAvailable(): boolean {
  return typeof navigator !== "undefined" && "getGamepads" in navigator;
}

export function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua);
  const webkit = /WebKit/.test(ua);
  const notChrome = !/CriOS|Chrome/.test(ua);
  return iOS && webkit && notChrome;
}

export function hasAnyHapticOutput(): boolean {
  return isGamepadApiAvailable() || isVibrationApiAvailable();
}

export function getDefaultOutputTarget(): OutputTarget {
  if (isMobileBrowser()) {
    return "phone";
  }
  return "gamepad";
}
