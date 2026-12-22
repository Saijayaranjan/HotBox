import { useEffect, useRef } from "react";

import { observeResize } from "~/lib/observeResize";
import { useOwnerWindow } from "../../lib/ownerWindow";
import { paintEffortPixels } from "./effortPixels";

const FRAME_MS = 1000 / 30;

interface Aim {
  readonly heat: number;
  readonly inset: number;
}

/** The pixels behind the knob. A higher level brings more of them, brighter and faster. */
export function EffortPixelBand({ heat, inset }: Aim) {
  const ref = useRef<HTMLCanvasElement>(null);
  const aimRef = useRef<{ aim: Aim; steppedAt: number }>({
    aim: { heat, inset },
    steppedAt: -Infinity,
  });
  const redrawRef = useRef<(() => void) | null>(null);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- hands the chosen level to the canvas animation, which eases toward it
  useEffect(() => {
    const { aim, steppedAt } = aimRef.current;
    aimRef.current = {
      aim: { heat, inset },
      steppedAt: heat > aim.heat ? view.performance.now() : steppedAt,
    };
    redrawRef.current?.();
  }, [heat, inset, view]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws the pixel animation to a canvas while the slider is shown
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let shown = aimRef.current.aim.heat;
    let flow = 0;
    let seconds = 0;
    let before = view.performance.now();
    let frame = 0;
    let timer = 0;
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0 || height === 0) return;
      const ratio = view.devicePixelRatio;
      const pixelWidth = Math.round(width * ratio);
      const pixelHeight = Math.round(height * ratio);
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
      }
      const now = view.performance.now();
      const { aim, steppedAt } = aimRef.current;
      if (still) {
        shown = aim.heat;
      } else {
        const elapsed = Math.min(0.1, (now - before) / 1000);
        // Settles with the knob, which takes about a quarter of a second.
        shown += (aim.heat - shown) * (1 - Math.exp(-elapsed * 14));
        seconds += elapsed;
        flow += elapsed * (0.3 + 0.8 * shown);
      }
      before = now;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      paintEffortPixels(context, {
        width,
        height,
        dark: canvas.ownerDocument.documentElement.classList.contains("dark"),
        knob: aim.inset + shown * (width - aim.inset * 2),
        heat: shown,
        flow,
        seconds,
        sinceStep: still ? Infinity : (now - steppedAt) / 1000,
      });
    };
    const tick = () => {
      draw();
      timer = view.setTimeout(() => {
        frame = view.requestAnimationFrame(tick);
      }, FRAME_MS - 8);
    };
    if (still) {
      redrawRef.current = draw;
      draw();
    } else {
      tick();
    }
    const stopObserving = observeResize(canvas, draw);
    return () => {
      redrawRef.current = null;
      view.clearTimeout(timer);
      view.cancelAnimationFrame(frame);
      stopObserving();
    };
  }, [view]);
  return <canvas ref={ref} aria-hidden data-effort-pixels />;
}
