import { Coordinates, Qibla } from "adhan";
import { canRequestMotionPermission } from "../lib/platform";

let qiblaBearing = 0;
let currentHeading = 0;
let currentAccuracy: number | null = null;
// Whether this browser has DeviceOrientationEvent.requestPermission (iOS
// Safari, newer Chrome). Known at load time, so the "Enable compass" button
// can be decided before the Qibla tab is first opened.
const needsPermission = canRequestMotionPermission();
let receivingHeadings = false;
let lastRotation = 0;
let lastDispatchedAccuracy: number | null = null;
let arrowEl: HTMLElement | null = null;
let pendingFrame = false;
let permissionGranted = false;

export function getCurrentAccuracy(): number | null {
  return currentAccuracy;
}

export function initCompass(lat: number, lng: number): void {
  const coordinates = new Coordinates(lat, lng);
  qiblaBearing = Qibla(coordinates);
  console.log("[islam] qibla bearing:", qiblaBearing);

  // Chrome still sends events without requestPermission while its sensor
  // setting is "Allow", so we listen straight away and only show the button
  // as a fallback until the first heading arrives. iOS sends nothing until
  // the user taps the button.

  // Reset cached arrow element in case it was invalidated by destroyCompass
  arrowEl = null;

  showCompass();
  startCompass();
}

function startCompass(): void {
  attachListener();
}

function attachListener(): void {
  if (typeof (window as any).DeviceOrientationEvent === "undefined") return;
  // Use only one event source to avoid duplicate calls per frame.
  // Prefer deviceorientationabsolute (Chrome) so alpha is relative to north.
  // iOS has no absolute event and gives webkitCompassHeading instead.
  // Adding the same listener twice is a no-op, so this is safe to repeat.
  if ("ondeviceorientationabsolute" in window) {
    window.addEventListener("deviceorientationabsolute", handleOrientation);
    console.log("[islam] compass listener attached (absolute)");
  } else {
    window.addEventListener("deviceorientation", handleOrientation);
    console.log("[islam] compass listener attached (regular)");
  }
}

/**
 * True when the user should see the "Enable compass" button: the browser
 * can ask for sensor permission, it hasn't been granted yet, and no heading
 * has arrived on its own.
 */
export function compassNeedsPermission(): boolean {
  return needsPermission && !permissionGranted && !receivingHeadings;
}

function handleOrientation(event: DeviceOrientationEvent): void {
  // Skip updates when page is in a background tab or compass is hidden
  if (document.hidden) return;
  if (!arrowEl) {
    arrowEl = document.getElementById("qibla-arrow");
    if (!arrowEl) return; // compass not yet shown
  }
  if (arrowEl.offsetParent === null) return; // compass has been hidden

  let heading: number | null = null;

  // iOS: webkitCompassHeading is the true compass heading (0 = north, clockwise)
  const webkitHeading = (event as any).webkitCompassHeading;
  if (typeof webkitHeading === "number" && !isNaN(webkitHeading)) {
    heading = webkitHeading;
    // iOS also exposes webkitCompassAccuracy (degrees, lower = better)
    const accuracy = (event as any).webkitCompassAccuracy;
    if (typeof accuracy === "number" && !isNaN(accuracy)) {
      currentAccuracy = accuracy;
      // Only dispatch when crossing the 20° threshold to avoid redundant events
      // and prevent flickering when accuracy oscillates around the boundary.
      const wasLowAccuracy =
        lastDispatchedAccuracy !== null && lastDispatchedAccuracy > 20;
      const isLowAccuracy = accuracy > 20;
      if (wasLowAccuracy !== isLowAccuracy) {
        lastDispatchedAccuracy = accuracy;
        window.dispatchEvent(
          new CustomEvent("qibla:accuracy", { detail: { accuracy } }),
        );
      }
    }
  } else if (event.alpha !== null) {
    // Android/other: alpha is counterclockwise, convert to compass heading
    // Only use if event.absolute is true (means it's relative to Earth, not arbitrary)
    if (event.absolute) {
      heading = 360 - event.alpha;
    } else {
      // Non-absolute alpha is unreliable for compass — skip
      return;
    }
  }

  if (heading !== null) {
    if (!receivingHeadings) {
      receivingHeadings = true;
      window.dispatchEvent(new CustomEvent("qibla:active"));
    }
    currentHeading = heading;
    updateArrow();
  }
}

function updateArrow(): void {
  // Arrow points to Qibla relative to device heading
  // qiblaBearing: direction to Mecca from north (clockwise)
  // currentHeading: direction device top is pointing from north (clockwise)
  const target = qiblaBearing - currentHeading;

  // Choose the equivalent angle closest to the last applied rotation so
  // the CSS transition always takes the shortest path. Without this,
  // normalizing the target to [-180, 180] each frame can cause the value
  // to oscillate between +180° and -180° (same visual direction, different
  // CSS values) when sensor noise puts the raw value near the boundary.
  let delta = ((target - lastRotation) % 360 + 540) % 360 - 180;
  const newRotation = lastRotation + delta;

  // Deadband: ignore tiny changes (< 0.5°) to prevent jitter from sensor noise
  if (Math.abs(delta) < 0.5) return;
  lastRotation = newRotation;

  // Defer the DOM write to the next animation frame so we batch with other
  // visual updates and avoid forcing style recalc in the sensor event handler.
  if (!pendingFrame) {
    pendingFrame = true;
    requestAnimationFrame(() => {
      pendingFrame = false;
      if (arrowEl) {
        arrowEl.style.transform = `rotate(${lastRotation}deg)`;
      }
    });
  }
}

export async function requestCompassPermission(): Promise<void> {
  if (!needsPermission) return;

  try {
    console.log("[islam] requesting compass permission...");
    const permissionResult = await (
      DeviceOrientationEvent as any
    ).requestPermission();
    console.log("[islam] compass permission:", permissionResult);
    permissionGranted = permissionResult === "granted";
    if (permissionGranted) attachListener();
  } catch (err) {
    console.error("[islam] compass permission error:", err);
  }
}

function showCompass(): void {
  const el = document.getElementById("qibla-compass");
  if (el) {
    el.removeAttribute("hidden");
  }
}

// Cleanup
export function destroyCompass(): void {
  window.removeEventListener("deviceorientation", handleOrientation);
  window.removeEventListener("deviceorientationabsolute", handleOrientation);
}
