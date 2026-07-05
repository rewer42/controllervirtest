import * as Haptics from "expo-haptics";

export function tapFeedback(): void {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

export function stopFeedback(): void {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
}
