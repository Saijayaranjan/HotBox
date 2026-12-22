import { useEffect, useRef, useState } from "react";

import { useOwnerWindow } from "../../lib/ownerWindow";
import { observeResize } from "~/lib/observeResize";
import { cn } from "~/lib/utils";

const LOOP_SECONDS = 90;
const FRAME_MS = 1000 / 24;
/** Hairlines look the same above this, and every extra pixel is composited on each frame. */
const MAX_PIXEL_RATIO = 1.5;
/** The field was drawn for a phone; a desktop window shows it at this scale. */
const SCALE = 2.1;
const CELL = 5 * SCALE;
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const { sin, cos } = Math;

interface Field {
  readonly columns: number;
  readonly rows: number;
  /** Five coefficients per grid point: the base height and four slow harmonics. */
  readonly samples: Float32Array;
}

/** Only the coefficients depend on position, so a frame is one weighted sum per grid point. */
function buildField(width: number, height: number): Field {
  const columns = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  const samples = new Float32Array((columns + 1) * (rows + 1) * 5);
  let at = 0;
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      const x = ((i - columns / 2) * 5) / 94;
      const y = ((j - rows * 0.48) * 5) / 88;
      const u =
        x +
        0.25 * sin(1.6 * y + 0.7 * x) +
        0.069 * cos(3.4 * y - 1.9 * x) +
        0.011 * sin(7 * y + 4 * x);
      const v =
        y +
        0.25 * cos(1.7 * x - 0.4 * y) +
        0.063 * sin(x * 2.8 + y * 4.1) +
        0.009 * cos(8 * x - 6 * y);
      const a = u * 0.86 + v * 1.38;
      const b = v * 1.04 - u * 1.56;
      samples[at++] =
        6.5 * sin(a + 0.16) +
        3.2 * cos(b + 0.84) +
        1.2 * sin(2.1 * b - 0.8 * a) +
        0.55 * cos(2.35 * a + 1.8 * b);
      samples[at++] = 2.65 * cos(a) + 1.8 * sin(b);
      samples[at++] = 1.9 * sin(a - 0.25 * b) + 1.6 * cos(b);
      samples[at++] = 0.67 * sin(u * 2.6 + v * 0.86) + 0.38 * cos(2.9 * v - 2.2 * u);
      samples[at++] = 0.82 * cos(v * 2.9 + u * 1.66) + 0.48 * sin(3.4 * u - 0.8 * v);
    }
  }
  return { columns, rows, samples };
}

/** Marching squares over the field at this moment; every fifth line is a major one. */
function traceField({ columns, rows, samples }: Field, seconds: number, z: Float32Array) {
  const phase = (seconds * 2 * Math.PI) / LOOP_SECONDS;
  const c = cos(phase) * 0.55;
  const s = sin(phase) * 0.55;
  const cc = cos(2 * phase) * 0.22;
  const ss = sin(2 * phase) * 0.22;
  // Sweeping the levels keeps flat ground moving; every harmonic ends the loop where it began.
  const sweep = 0.85 * sin(3 * phase) + 0.35 * sin(5 * phase);
  for (let p = 0, q = 0; p < z.length; p += 1, q += 5) {
    z[p] =
      0.64 *
        (samples[q]! +
          c * samples[q + 1]! +
          s * samples[q + 2]! +
          cc * samples[q + 3]! +
          ss * samples[q + 4]!) +
      sweep;
  }
  const minor = new Path2D();
  const major = new Path2D();
  for (let j = 0; j < rows; j += 1) {
    for (let i = 0; i < columns; i += 1) {
      const p = j * (columns + 1) + i;
      const a = z[p]!;
      const b = z[p + 1]!;
      const d = z[p + columns + 1]!;
      const e = z[p + columns + 2]!;
      const low = Math.floor(Math.min(a, b, d, e)) + 1;
      const high = Math.floor(Math.max(a, b, d, e));
      const x = i * CELL;
      const y = j * CELL;
      for (let h = low; h <= high; h += 1) {
        const path = h % 5 === 0 ? major : minor;
        const topX = x + (CELL * (h - a)) / (b - a);
        const bottomX = x + (CELL * (h - d)) / (e - d);
        const leftY = y + (CELL * (h - a)) / (d - a);
        const rightY = y + (CELL * (h - b)) / (e - b);
        const line = (fromX: number, fromY: number, toX: number, toY: number) => {
          path.moveTo(fromX, fromY);
          path.lineTo(toX, toY);
        };
        const corners = (a >= h ? 1 : 0) | (b >= h ? 2 : 0) | (e >= h ? 4 : 0) | (d >= h ? 8 : 0);
        switch (Math.min(corners, 15 - corners)) {
          case 1:
            line(x, leftY, topX, y);
            break;
          case 2:
            line(topX, y, x + CELL, rightY);
            break;
          case 3:
            line(x, leftY, x + CELL, rightY);
            break;
          case 4:
            line(x + CELL, rightY, bottomX, y + CELL);
            break;
          case 5:
            if ((a - h) * (e - h) > (b - h) * (d - h)) {
              line(topX, y, x + CELL, rightY);
              line(bottomX, y + CELL, x, leftY);
            } else {
              line(topX, y, x, leftY);
              line(bottomX, y + CELL, x + CELL, rightY);
            }
            break;
          case 6:
            line(topX, y, bottomX, y + CELL);
            break;
          case 7:
            line(x, leftY, bottomX, y + CELL);
            break;
        }
      }
    }
  }
  return { minor, major };
}

/** Slow terrain contours behind an empty chat. They fade away once the conversation starts. */
export function TopologyBackdrop({ active }: { readonly active: boolean }) {
  const [mounted, setMounted] = useState(active);
  if (active && !mounted) setMounted(true);
  return mounted ? (
    <div
      aria-hidden
      data-topology-backdrop
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ease-out starting:opacity-0 motion-reduce:transition-none",
        active ? "opacity-100" : "opacity-0",
      )}
      onTransitionEnd={() => {
        if (!active) setMounted(false);
      }}
    >
      <TopologyCanvas moving={active} />
    </div>
  ) : null;
}

function TopologyCanvas({ moving }: { readonly moving: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws the contour animation to a canvas and stops its frames when nobody can see them
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = view.matchMedia(REDUCED_MOTION);
    let field: Field | null = null;
    let heights = new Float32Array(0);
    let frame = 0;

    const draw = (now: number) => {
      if (!field) return;
      const seconds = reduced.matches ? 11 : (now / 1000 + 11) % LOOP_SECONDS;
      const { minor, major } = traceField(field, seconds, heights);
      const ratio = Math.min(view.devicePixelRatio, MAX_PIXEL_RATIO);
      const dark = view.document.documentElement.classList.contains("dark");
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
      context.strokeStyle = dark ? "#fff" : "#000";
      context.lineCap = "round";
      context.globalAlpha = dark ? 0.2 : 0.15;
      context.lineWidth = 0.9;
      context.stroke(minor);
      context.globalAlpha = dark ? 0.3 : 0.21;
      context.lineWidth = 1.1;
      context.stroke(major);
    };
    let timer = 0;
    // A timer between frames, so the page does not wake for the frames it would skip.
    const tick = (now: number) => {
      draw(now);
      timer = view.setTimeout(() => {
        frame = view.requestAnimationFrame(tick);
      }, FRAME_MS - 8);
    };
    const stop = () => {
      view.clearTimeout(timer);
      view.cancelAnimationFrame(frame);
    };
    const restart = () => {
      stop();
      if (moving && !reduced.matches && !view.document.hidden && view.document.hasFocus()) {
        frame = view.requestAnimationFrame(tick);
      } else {
        draw(view.performance.now());
      }
    };
    const stopObserving = observeResize(canvas, () => {
      const { clientWidth, clientHeight } = canvas;
      if (clientWidth === 0 || clientHeight === 0) return;
      const ratio = Math.min(view.devicePixelRatio, MAX_PIXEL_RATIO);
      canvas.width = Math.round(clientWidth * ratio);
      canvas.height = Math.round(clientHeight * ratio);
      field = buildField(clientWidth, clientHeight);
      heights = new Float32Array((field.columns + 1) * (field.rows + 1));
      draw(view.performance.now());
    });
    restart();
    view.document.addEventListener("visibilitychange", restart);
    reduced.addEventListener("change", restart);
    view.addEventListener("focus", restart);
    view.addEventListener("blur", restart);
    return () => {
      stop();
      view.removeEventListener("focus", restart);
      view.removeEventListener("blur", restart);
      stopObserving();
      view.document.removeEventListener("visibilitychange", restart);
      reduced.removeEventListener("change", restart);
    };
  }, [moving, view]);
  return <canvas ref={ref} className="size-full" />;
}
