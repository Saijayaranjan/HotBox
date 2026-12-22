import { useEffect, useRef } from "react";

import { useOwnerWindow } from "~/lib/ownerWindow";
import { observeResize } from "~/lib/observeResize";
import { paintPixelBar, readShades } from "~/lib/pixelBar";

const FRAME_MS = 1000 / 14;
const GROW_MS = 650;

interface PixelBarProps {
  /** Laid end to end; shares are of the bar's whole width. */
  readonly parts: ReadonlyArray<{
    readonly color: string;
    readonly share: number;
    readonly dim?: boolean;
  }>;
  readonly reserve?: number;
  readonly cell?: number;
  /** Keeps moving once it has grown. For a few bars at a time, not for a table of them. */
  readonly lively?: boolean;
  /** Milliseconds before it starts to grow, so a list fills in order. */
  readonly delay?: number;
}

/** A solid bar of pixels that fills its parent, growing from the start when it appears. */
export function PixelBar(props: PixelBarProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  const propsRef = useRef(props);
  const wakeRef = useRef<(() => void) | null>(null);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands new values to the canvas, which keeps drawing without growing again
  useEffect(() => {
    propsRef.current = props;
    wakeRef.current?.();
  });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws the bar to a canvas for as long as it is shown
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = view.performance.now();
    let timer = 0;
    const draw = () => {
      const { parts, reserve = 0, cell = 2, lively = false, delay = 0 } = propsRef.current;
      const { clientWidth: width, clientHeight: height } = canvas;
      const elapsed = view.performance.now() - began;
      const grown = still ? 1 : Math.min(1, Math.max(0, (elapsed - delay) / GROW_MS));
      if (grown === 1 && (still || !lively)) {
        view.clearInterval(timer);
        timer = 0;
      }
      if (width === 0 || view.document.hidden) return;
      const ratio = view.devicePixelRatio;
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      paintPixelBar(context, {
        width,
        height,
        cell,
        parts: parts.map((part) => ({
          share: part.share * (1 - (1 - grown) ** 3),
          shades: readShades(canvas, part.color),
          dim: part.dim ?? false,
        })),
        reserve,
        seconds: still ? 0 : elapsed / 1000,
        lively: lively && !still,
      });
    };
    const start = () => {
      if (timer === 0 && !still) timer = view.setInterval(draw, FRAME_MS);
    };
    draw();
    start();
    wakeRef.current = draw;
    const stopObserving = observeResize(canvas, draw);
    return () => {
      wakeRef.current = null;
      view.clearInterval(timer);
      stopObserving();
    };
  }, [view]);
  return <canvas ref={ref} aria-hidden data-pixel-canvas />;
}
