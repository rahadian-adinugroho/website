import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Chrome on Android: has the absolute event and, since the 2026 Chrome
// update, DeviceOrientationEvent.requestPermission too.
function setUpChromeAndroid(withRequestPermission: boolean) {
  class FakeDeviceOrientationEvent extends Event {}
  if (withRequestPermission) {
    (FakeDeviceOrientationEvent as any).requestPermission = vi.fn().mockResolvedValue("granted");
  }
  vi.stubGlobal("DeviceOrientationEvent", FakeDeviceOrientationEvent);
  (window as any).DeviceOrientationEvent = FakeDeviceOrientationEvent;
  (window as any).ondeviceorientationabsolute = null;
  return FakeDeviceOrientationEvent;
}

// iOS Safari: requestPermission, no absolute event.
function setUpIOS() {
  class FakeDeviceOrientationEvent extends Event {}
  (FakeDeviceOrientationEvent as any).requestPermission = vi.fn().mockResolvedValue("granted");
  vi.stubGlobal("DeviceOrientationEvent", FakeDeviceOrientationEvent);
  (window as any).DeviceOrientationEvent = FakeDeviceOrientationEvent;
  delete (window as any).ondeviceorientationabsolute;
  return FakeDeviceOrientationEvent;
}

function orientationEvent(type: string, props: Record<string, unknown>): Event {
  const e = new Event(type);
  Object.assign(e, props);
  return e;
}

describe("qibla compass", () => {
  let addSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.resetModules();
    document.body.innerHTML = `
      <div id="qibla-compass" hidden><div id="qibla-arrow"></div></div>`;
    addSpy = vi.spyOn(window, "addEventListener");
  });

  afterEach(() => {
    addSpy.mockRestore();
    vi.unstubAllGlobals();
    delete (window as any).ondeviceorientationabsolute;
  });

  it("listens to the absolute event on Chrome Android even when requestPermission exists", async () => {
    setUpChromeAndroid(true);
    const qibla = await import("./qibla");
    qibla.initCompass(-6.2, 106.8);

    const types = addSpy.mock.calls.map((c) => c[0]);
    expect(types).toContain("deviceorientationabsolute");
    expect(types).not.toContain("deviceorientation");
    qibla.destroyCompass();
  });

  it("listens to the absolute event on older Chrome without requestPermission", async () => {
    setUpChromeAndroid(false);
    const qibla = await import("./qibla");
    qibla.initCompass(-6.2, 106.8);

    expect(addSpy.mock.calls.map((c) => c[0])).toContain("deviceorientationabsolute");
    expect(qibla.compassNeedsPermission()).toBe(false);
    qibla.destroyCompass();
  });

  it("stops asking for permission once an absolute heading arrives", async () => {
    setUpChromeAndroid(true);
    const qibla = await import("./qibla");
    const onActive = vi.fn();
    window.addEventListener("qibla:active", onActive);
    qibla.initCompass(-6.2, 106.8);
    expect(qibla.compassNeedsPermission()).toBe(true);

    // happy-dom has no layout, so make the arrow look visible
    const arrow = document.getElementById("qibla-arrow")!;
    Object.defineProperty(arrow, "offsetParent", { get: () => document.body });

    window.dispatchEvent(
      orientationEvent("deviceorientationabsolute", { alpha: 90, absolute: true }),
    );

    expect(onActive).toHaveBeenCalledTimes(1);
    expect(qibla.compassNeedsPermission()).toBe(false);
    window.removeEventListener("qibla:active", onActive);
    qibla.destroyCompass();
  });

  it("knows iOS needs the permission button before the compass starts", async () => {
    setUpIOS();
    const qibla = await import("./qibla");
    // The app decides the button when location arrives, which can be
    // before the Qibla tab (and initCompass) ever runs.
    expect(qibla.compassNeedsPermission()).toBe(true);
  });

  it("uses the regular event on iOS and asks for permission", async () => {
    const Fake = setUpIOS();
    const qibla = await import("./qibla");
    qibla.initCompass(-6.2, 106.8);

    expect(addSpy.mock.calls.map((c) => c[0])).toContain("deviceorientation");
    expect(qibla.compassNeedsPermission()).toBe(true);

    await qibla.requestCompassPermission();
    expect((Fake as any).requestPermission).toHaveBeenCalled();
    expect(qibla.compassNeedsPermission()).toBe(false);
    qibla.destroyCompass();
  });
});
