import { useEffect, useRef } from "react";

import { observeResize } from "~/lib/observeResize";
import { readShades, shadeAt } from "~/lib/pixelBar";

const CELL = 3;
const GROW_MS = 520;
const STAGGER_MS = 260;

interface UsageColumnsProps {
  readonly columns: ReadonlyArray<
    ReadonlyArray<{ readonly color: string; readonly value: number; readonly faded: boolean }>
  >;
  readonly max: number;
  /** Height kept free above the highest value, as a share of the plot. */
  readonly headroom: number;
  readonly pointedAt: number | null;
}

/** Stacked columns of solid pixels. They rise from the axis once, then hold still. */
export function UsageColumns(props: UsageColumnsProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const redrawRef = useRef<(() => void) | null>(null);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands new values and the pointed column to the canvas
  useEffect(() => {
    propsRef.current = props;
    redrawRef.current?.();
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws the columns to a canvas, animating only their first appearance
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let frame = 0;
    const draw = () => {
      const { columns, max, headroom, pointedAt } = propsRef.current;
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0 || columns.length === 0) return;
      const ratio = window.devicePixelRatio;
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      const elapsed = performance.now() - began;
      const slot = width / columns.length;
      const wide = Math.max(1, Math.min(9, Math.floor((slot - 2) / CELL)));
      const rows = (height * (1 - headroom)) / CELL;
      columns.forEach((parts, index) => {
        const left = Math.round(index * slot + (slot - wide * CELL) / 2);
        const late = (index / columns.length) * STAGGER_MS;
        const grown = still ? 1 : Math.min(1, Math.max(0, (elapsed - late) / GROW_MS));
        const rise = 1 - (1 - grown) ** 3;
        const present = parts.filter((part) => part.value > 0);
        const total = present.reduce((sum, part) => sum + part.value, 0);
        const tall = max > 0 ? Math.max(1, (total / max) * rows) * rise : 0;
        let below = 0;
        present.forEach((part, position) => {
          const shades = readShades(canvas, part.color);
          const from = Math.round((below / total) * tall);
          below += part.value;
          // One empty row keeps stacked providers apart.
          const to = Math.round((below / total) * tall) - (position < present.length - 1 ? 1 : 0);
          context.globalAlpha =
            (part.faded ? 0.4 : 1) * (pointedAt === null || pointedAt === index ? 1 : 0.35);
          for (let row = from; row < Math.max(from + 1, to); row++) {
            for (let column = 0; column < wide; column++) {
              const top = row >= to - 1 ? 0.7 : 0;
              const level = 1 + (row / Math.max(1, rows)) * 1.5 + top;
              context.fillStyle = shadeAt(shades, level, column, row);
              context.fillRect(left + column * CELL, height - (row + 1) * CELL, CELL, CELL);
            }
          }
        });
      });
      context.globalAlpha = 1;
      if (!still && elapsed < GROW_MS + STAGGER_MS) {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
      }
    };
    draw();
    redrawRef.current = draw;
    const stopObserving = observeResize(canvas, draw);
    return () => {
      redrawRef.current = null;
      cancelAnimationFrame(frame);
      stopObserving();
    };
  }, []);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 size-full" />;
}
