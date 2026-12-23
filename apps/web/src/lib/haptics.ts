import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle } from "@capacitor/haptics";

export function triggerHapticTap(style: "light" | "medium" = "light"): void {
  if (typeof window === "undefined") return;
  if (Capacitor.isNativePlatform()) {
    void Haptics.impact({
      style: style === "medium" ? ImpactStyle.Medium : ImpactStyle.Light,
    }).catch(() => {});
    return;
  }
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(style === "medium" ? 12 : 7);
    } catch {
      // Safe fallback when vibration is unavailable
    }
  }
}
