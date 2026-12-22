import { useEffect, useRef } from "react";

import { useOwnerWindow } from "../../lib/ownerWindow";
import { paintEffortPixels } from "./effortPixels";
import { paintFastPixels } from "./fastPixels";

const FRAME_MS = 1000 / 24;

export type PixelMode = "fast" | "ultrafast" | "ultracode";

/** Pixels behind a mode's label while it is on. Switching it on plays its entrance. */
export function ModePixels({ mode, on }: { readonly mode: PixelMode; readonly on: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const seenRef = useRef(false);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- draws the mode's animation to a canvas while it is on
  useEffect(() => {
    // A mode that was on when the picker opened has nothing to announce.
    const switched = seenRef.current;
    seenRef.current = true;
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!on || !canvas || !context) return;
    const still = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = view.performance.now();
    const draw = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0 || height === 0) return;
      const ratio = view.devicePixelRatio;
      if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
      if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const seconds = still ? 1 : (view.performance.now() - began) / 1000;
      const sinceOn = switched && !still ? seconds : Infinity;
      if (mode === "ultracode") {
        paintEffortPixels(context, {
          width,
          height,
          dark: canvas.ownerDocument.documentElement.classList.contains("dark"),
          knob: width,
          heat: 1,
          flow: seconds,
          seconds,
          sinceStep: sinceOn,
        });
      } else {
        paintFastPixels(context, { width, height, seconds, sinceOn, ultra: mode === "ultrafast" });
      }
    };
    draw();
    if (still) return;
    const timer = view.setInterval(draw, FRAME_MS);
    return () => view.clearInterval(timer);
  }, [mode, on, view]);
  return <canvas ref={ref} aria-hidden data-mode-pixels hidden={!on} />;
}
