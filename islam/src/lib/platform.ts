// Platform checks used by the compass and location UI.
//
// Do not use DeviceOrientationEvent.requestPermission to detect iOS: Chrome
// on Android now has the same method, so that check is true on Android too.

/** True on iPhone, iPod and iPad (iPadOS reports itself as a Mac). */
export function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  if (/iPad|iPhone|iPod/.test(navigator.userAgent)) return true;
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/** True when the browser has DeviceOrientationEvent.requestPermission (iOS Safari, newer Chrome). */
export function canRequestMotionPermission(): boolean {
  return (
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown })
      .requestPermission === "function"
  );
}
