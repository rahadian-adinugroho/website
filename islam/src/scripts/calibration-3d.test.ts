import { describe, it, expect, afterEach } from "vitest";
import {
  figure8Point,
  buildFrames,
  buildCss,
  buildPathData,
  mountCalibration3D,
} from "./calibration-3d";

describe("calibration 3D guide", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    document.getElementById("calibration-3d-style")?.remove();
  });

  it("traces a closed figure-8 that crosses the centre", () => {
    const start = figure8Point(0);
    const end = figure8Point(1);
    expect(end.x).toBeCloseTo(start.x, 5);
    expect(end.y).toBeCloseTo(start.y, 5);

    // Quarter and three-quarter points are the crossing in the middle.
    expect(figure8Point(0.25).x).toBeCloseTo(0, 5);
    expect(figure8Point(0.25).y).toBeCloseTo(0, 5);
    expect(figure8Point(0.75).x).toBeCloseTo(0, 5);

    // Left and right loops.
    expect(figure8Point(0).x).toBeGreaterThan(0);
    expect(figure8Point(0.5).x).toBeLessThan(0);
  });

  it("turns the phone to point along the path", () => {
    const frames = buildFrames(96);
    // At the crossing (p = 0.25) the path heads down-left, so the phone's
    // top, which starts pointing up, has turned past 180 degrees or the
    // equivalent the other way.
    const i = 24;
    const a = frames[i - 1];
    const b = frames[i + 1];
    const heading = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const expected = heading + 90;
    const diff = ((frames[i].rotateZ - expected) % 360 + 540) % 360 - 180;
    expect(Math.abs(diff)).toBeLessThan(5);
  });

  it("loops without a jump: same pose at the start and end", () => {
    const frames = buildFrames(96);
    const first = frames[0];
    const last = frames[frames.length - 1];
    const mod = (n: number) => ((n % 360) + 360) % 360;
    expect(mod(last.rotateZ)).toBeCloseTo(mod(first.rotateZ), 0);
    expect(mod(last.rotateY)).toBeCloseTo(mod(first.rotateY), 0);
    expect(last.rotateX).toBeCloseTo(first.rotateX, 5);
  });

  it("never turns more than a small step between frames", () => {
    const frames = buildFrames(96);
    for (let i = 1; i < frames.length; i++) {
      expect(Math.abs(frames[i].rotateZ - frames[i - 1].rotateZ)).toBeLessThan(45);
    }
  });

  it("shows the screen moving right and the back moving left", () => {
    const frames = buildFrames(96);
    for (let i = 1; i < frames.length - 1; i++) {
      const dx = frames[i + 1].x - frames[i - 1].x;
      const dy = frames[i + 1].y - frames[i - 1].y;
      const len = Math.hypot(dx, dy);
      if (dx / len > 0.9) expect(frames[i].rotateY).toBeLessThan(30);
      if (dx / len < -0.9) expect(frames[i].rotateY).toBeGreaterThan(150);
    }
  });

  it("rises through each end of the figure-8", () => {
    // Just after the right end (p = 0) and just after the left end (p = 0.5)
    // the phone is moving up, which is negative y on screen.
    expect(figure8Point(0.02).y).toBeLessThan(figure8Point(0).y);
    expect(figure8Point(0.52).y).toBeLessThan(figure8Point(0.5).y);
  });

  it("builds keyframes and a reduced-motion fallback", () => {
    const css = buildCss();
    expect(css).toContain("@keyframes calibration-3d-figure8");
    expect(css).toContain("preserve-3d");
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*animation: none/);
  });

  it("builds a closed SVG path", () => {
    const d = buildPathData();
    expect(d.startsWith("M ")).toBe(true);
    expect(d.endsWith(" Z")).toBe(true);
  });

  it("adds the guide on mount and removes it and its styles on cleanup", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);

    const cleanup = mountCalibration3D(container);
    expect(container.querySelector(".cal3d-stage")).not.toBeNull();
    expect(container.querySelectorAll(".cal3d-face")).toHaveLength(6);
    expect(document.getElementById("calibration-3d-style")).not.toBeNull();

    cleanup();
    expect(container.querySelector(".cal3d-stage")).toBeNull();
    expect(document.getElementById("calibration-3d-style")).toBeNull();
  });

  it("does not add the styles twice when mounted again", () => {
    const container = document.createElement("div");
    document.body.appendChild(container);
    const a = mountCalibration3D(container);
    a();
    const b = mountCalibration3D(container);
    expect(document.querySelectorAll("#calibration-3d-style")).toHaveLength(1);
    b();
  });
});
