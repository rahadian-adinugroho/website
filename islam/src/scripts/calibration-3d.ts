// 3D figure-8 calibration guide for the "About accuracy" popup.
//
// Built from plain DOM and CSS 3D transforms (no WebGL, no library), so it
// costs nothing until the popup opens: QiblaCompass.astro imports this file
// on demand and calls mountCalibration3D() on open and the returned cleanup
// on close. The motion is one CSS @keyframes animation, which the browser
// runs on the compositor with no JavaScript per frame. People who ask for
// reduced motion get a still, tilted phone instead.

const STYLE_ID = "calibration-3d-style";
const ANIMATION = "calibration-3d-figure8";
const DURATION_S = 6;
const SAMPLES = 96;

/** Size of the figure-8, in px, on the stage. */
const WIDTH = 80;
const HEIGHT = 34;

/** Phone body, in px. */
const PHONE_W = 30;
const PHONE_H = 56;
const PHONE_D = 6;

export interface Figure8Frame {
  x: number;
  y: number;
  /** Small turn toward the direction of travel, like a wrist does. */
  rotateZ: number;
  /** Lean back so the top points away and the bottom faces the viewer. */
  rotateX: number;
  /** Roll around the long axis: 0 = screen up, 180 = screen down. */
  rotateY: number;
}

/** How far the phone leans back, so it's held like in a hand. */
const BASE_TILT = 35;

/** Point at progress p (0..1) along a figure-8 (lemniscate of Bernoulli). */
export function figure8Point(p: number): { x: number; y: number } {
  // Negative so the phone rises through each end of the figure-8.
  const t = -p * Math.PI * 2;
  const s = Math.sin(t);
  const c = Math.cos(t);
  const d = 1 + s * s;
  return { x: (WIDTH * c) / d, y: (HEIGHT * 2 * s * c) / d };
}

/** Direction of travel at p, in degrees clockwise from the +x axis. */
function travelAngle(p: number): number {
  const e = 1e-4;
  const a = figure8Point(p - e);
  const b = figure8Point(p + e);
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

/**
 * Frames for one figure-8, matching Raha's own recording of the motion with
 * the right hand. The phone is held leaning back, top pointing away and its
 * bottom edge always toward the viewer. Moving left to right the screen
 * faces up; moving right to left it faces down; it rolls over around its
 * long axis as it swings up through each end of the figure-8.
 */
export function buildFrames(samples: number = SAMPLES): Figure8Frame[] {
  const frames: Figure8Frame[] = [];
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const { x, y } = figure8Point(p);
    const heading = (travelAngle(p) * Math.PI) / 180;
    const vx = Math.cos(heading);
    frames.push({
      x,
      y,
      rotateZ: vx * 10,
      rotateX: BASE_TILT + Math.sin(p * Math.PI * 4) * 10,
      rotateY: 90 * (1 - vx),
    });
  }
  return frames;
}

function round(n: number): number {
  return Math.round(n * 100) / 100;
}

function frameTransform(f: Figure8Frame): string {
  return (
    `translate3d(${round(f.x)}px, ${round(f.y)}px, 0) ` +
    `rotateZ(${round(f.rotateZ)}deg) rotateX(${round(f.rotateX)}deg) rotateY(${round(f.rotateY)}deg)`
  );
}

/** CSS for the stage, the phone faces and the figure-8 keyframes. */
export function buildCss(): string {
  const frames = buildFrames();
  const steps = frames.map(
    (f, i) => `${round((i / SAMPLES) * 100)}% { transform: ${frameTransform(f)}; }`,
  );
  const hw = PHONE_W / 2;
  const hh = PHONE_H / 2;
  const hd = PHONE_D / 2;
  return `
.cal3d-stage { position: relative; width: 220px; height: 140px; perspective: 600px; }
.cal3d-scene { position: absolute; inset: 0; transform-style: preserve-3d; transform: rotateX(20deg); }
.cal3d-path { position: absolute; left: 50%; top: 50%; width: ${WIDTH * 2 + 20}px; height: ${HEIGHT * 2 + 20}px;
  margin-left: -${WIDTH + 10}px; margin-top: -${HEIGHT + 10}px; overflow: visible; }
.cal3d-mover { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform-style: preserve-3d;
  animation: ${ANIMATION} ${DURATION_S}s linear infinite; will-change: transform; }
.cal3d-phone { position: absolute; width: ${PHONE_W}px; height: ${PHONE_H}px; left: -${hw}px; top: -${hh}px;
  transform-style: preserve-3d; }
.cal3d-face { position: absolute; box-sizing: border-box; backface-visibility: hidden; }
.cal3d-front { width: ${PHONE_W}px; height: ${PHONE_H}px; transform: translateZ(${hd}px);
  background: #111827; border: 2px solid #374151; border-radius: 6px; display: flex; align-items: center; justify-content: center; }
.cal3d-back { width: ${PHONE_W}px; height: ${PHONE_H}px; transform: rotateY(180deg) translateZ(${hd}px);
  background: #16a34a; border-radius: 6px; }
.cal3d-left, .cal3d-right { width: ${PHONE_D}px; height: ${PHONE_H - 8}px; top: 4px; left: ${hw - hd}px; background: #15803d; }
.cal3d-left { transform: rotateY(-90deg) translateZ(${hw}px); }
.cal3d-right { transform: rotateY(90deg) translateZ(${hw}px); }
.cal3d-top, .cal3d-bottom { width: ${PHONE_W - 8}px; height: ${PHONE_D}px; left: 4px; top: ${hh - hd}px; background: #15803d; }
.cal3d-top { transform: rotateX(90deg) translateZ(${hh}px); }
.cal3d-bottom { transform: rotateX(-90deg) translateZ(${hh}px); }
.cal3d-screen-arrow { width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent;
  border-bottom: 16px solid #22c55e; }
@keyframes ${ANIMATION} { ${steps.join(" ")} }
@media (prefers-reduced-motion: reduce) {
  .cal3d-mover { animation: none; transform: ${frameTransform(buildFrames()[Math.round(SAMPLES * 0.125)])}; }
}`;
}

/** SVG path data for the dashed figure-8 drawn under the phone. */
export function buildPathData(): string {
  const parts: string[] = [];
  const ox = WIDTH + 10;
  const oy = HEIGHT + 10;
  for (let i = 0; i <= SAMPLES; i++) {
    const f = figure8Point(i / SAMPLES);
    parts.push(`${i === 0 ? "M" : "L"} ${round(f.x + ox)} ${round(f.y + oy)}`);
  }
  return parts.join(" ") + " Z";
}

function el(tag: string, className: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

/**
 * Build the 3D guide inside container. Returns a cleanup that removes the
 * guide and its styles, which also stops the animation.
 */
export function mountCalibration3D(container: HTMLElement): () => void {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = buildCss();
    document.head.appendChild(style);
  }

  const stage = el("div", "cal3d-stage");
  stage.setAttribute("aria-hidden", "true");
  const scene = el("div", "cal3d-scene");

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "cal3d-path text-gray-400 dark:text-gray-500");
  svg.setAttribute("viewBox", `0 0 ${WIDTH * 2 + 20} ${HEIGHT * 2 + 20}`);
  const path = document.createElementNS(svgNS, "path");
  path.setAttribute("d", buildPathData());
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.5");
  path.setAttribute("stroke-dasharray", "4 4");
  svg.appendChild(path);

  const mover = el("div", "cal3d-mover");
  const phone = el("div", "cal3d-phone");
  const front = el("div", "cal3d-face cal3d-front");
  front.appendChild(el("div", "cal3d-screen-arrow"));
  phone.append(
    front,
    el("div", "cal3d-face cal3d-back"),
    el("div", "cal3d-face cal3d-left"),
    el("div", "cal3d-face cal3d-right"),
    el("div", "cal3d-face cal3d-top"),
    el("div", "cal3d-face cal3d-bottom"),
  );
  mover.appendChild(phone);
  scene.append(svg, mover);
  stage.appendChild(scene);
  container.appendChild(stage);

  return () => {
    stage.remove();
    document.getElementById(STYLE_ID)?.remove();
  };
}
