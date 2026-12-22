import { useGT } from "gt-react";
import { useEffect, useRef } from "react";

import { useOwnerWindow } from "../../lib/ownerWindow";
import { DOG_HEIGHT, DOG_WIDTH, paintDog } from "./dogSprite";

/** Screen pixels to each of the dog's pixels. */
const CELL = 3;
const FRAME_MS = 85;
const RISE_FRAMES = 6;
const STAY_FRAMES = 130;

/** Say its name in the message box and it pops up behind the top edge, stays a while, and ducks. */
export function PixelDog({ onGone }: { readonly onGone: () => void }) {
  const gt = useGT();
  const view = useOwnerWindow();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pettedRef = useRef(-Infinity);
  const goneRef = useRef(onGone);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the exit callback current without restarting the visit
  useEffect(() => {
    goneRef.current = onGone;
  }, [onGone]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- plays the visit on a canvas, one drawn frame at a time
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const still = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let left = STAY_FRAMES;
    let up = still ? RISE_FRAMES : 0;
    const draw = () => {
      frame += 1;
      const happy = view.performance.now() - pettedRef.current < 1700;
      // Being petted is a reason to stay.
      if (happy) left = Math.max(left, 60);
      else left -= 1;
      if (left > 0) up = Math.min(RISE_FRAMES, up + 1);
      else if (still) up = 0;
      else up -= 1;
      if (up <= 0 && left <= 0) {
        view.clearInterval(timer);
        goneRef.current();
        return;
      }
      const hidden = Math.round((1 - up / RISE_FRAMES) * DOG_HEIGHT) * CELL;
      canvas.style.transform = `translateY(${hidden}px)`;
      paintDog(context, { frame: still ? 20 : frame, happy: happy && !still });
    };
    canvas.style.transform = `translateY(${DOG_HEIGHT * CELL}px)`;
    const timer = view.setInterval(draw, FRAME_MS);
    return () => view.clearInterval(timer);
  }, [view]);
  return (
    <div
      className="pointer-events-none absolute bottom-full left-6 z-10 overflow-hidden"
      style={{ width: DOG_WIDTH * CELL, height: DOG_HEIGHT * CELL }}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label={gt`Pet the dog`}
        // Petting must not take the cursor out of the message.
        onMouseDown={(event) => event.preventDefault()}
        className="pointer-events-auto cursor-pointer outline-none"
        onClick={() => {
          pettedRef.current = view.performance.now();
        }}
      >
        <canvas
          ref={canvasRef}
          width={DOG_WIDTH}
          height={DOG_HEIGHT}
          data-pixel-cat
          className="block"
          style={{ width: DOG_WIDTH * CELL, height: DOG_HEIGHT * CELL }}
        />
      </button>
    </div>
  );
}
