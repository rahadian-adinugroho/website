import { describe, it, expect, afterEach } from "vitest";
import {
  figure8Frame,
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
    const start = figure8Frame(0);
    const end = figure8Frame(1);
    expect(end.x).toBeCloseTo(start.x, 5);
    expect(end.y).toBeCloseTo(start.y, 5);

    // Quarter and three-quarter points are the crossing in the middle.
    expect(figure8Frame(0.25).x).toBeCloseTo(0, 5);
    expect(figure8Frame(0.25).y).toBeCloseTo(0, 5);
    expect(figure8Frame(0.75).x).toBeCloseTo(0, 5);

    // Left and right loops.
    expect(figure8Frame(0).x).toBeGreaterThan(0);
    expect(figure8Frame(0.5).x).toBeLessThan(0);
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
