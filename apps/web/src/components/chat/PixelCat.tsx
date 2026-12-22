import { useGT } from "gt-react";
import { useEffect, useRef, useState } from "react";

import { useOwnerWindow } from "../../lib/ownerWindow";
import { CAT_HEIGHT, CAT_WIDTH, paintCat } from "./catSprite";

const QUIET_MS = 25_000;
/** Screen pixels to each of the cat's pixels. */
const CELL = 3;
const STEP_MS = 75;
const SIT_FRAMES = 60;

/** A cat that wanders past when a new chat has sat untouched for a while. It likes being clicked. */
export function PixelCat() {
  const view = useOwnerWindow();
  const [out, setOut] = useState(false);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- waits for the keyboard and pointer to go quiet, which only the window reports
  useEffect(() => {
    if (out || view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const wait = () => {
      view.clearTimeout(timer);
      timer = view.setTimeout(() => setOut(true), QUIET_MS);
    };
    wait();
    view.addEventListener("keydown", wait);
    view.addEventListener("pointerdown", wait);
    return () => {
      view.clearTimeout(timer);
      view.removeEventListener("keydown", wait);
      view.removeEventListener("pointerdown", wait);
    };
  }, [out, view]);
  return out ? <WalkingCat onGone={() => setOut(false)} /> : null;
}

function WalkingCat({ onGone }: { readonly onGone: () => void }) {
  const gt = useGT();
  const view = useOwnerWindow();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pettedRef = useRef(-Infinity);
  const goneRef = useRef(onGone);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- keeps the animation's exit callback current without restarting the walk
  useEffect(() => {
    goneRef.current = onGone;
  }, [onGone]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- walks the sprite across its parent, one drawn step at a time
  useEffect(() => {
    const button = buttonRef.current;
    const context = canvasRef.current?.getContext("2d");
    if (!button?.parentElement || !context) return;
    const room = button.parentElement;
    const width = CAT_WIDTH * CELL;
    // Somewhere in the middle it stops for a look around.
    const rest = room.clientWidth * (0.3 + Math.random() * 0.35);
    let x = -width;
    let frame = 0;
    let sat = 0;
    const timer = view.setInterval(() => {
      frame += 1;
      const happy = view.performance.now() - pettedRef.current < 2200;
      const sitting = !happy && x >= rest && sat < SIT_FRAMES;
      if (sitting) sat += 1;
      if (!happy && !sitting) x += CELL;
      if (x > room.clientWidth) {
        view.clearInterval(timer);
        goneRef.current();
        return;
      }
      button.style.transform = `translateX(${x}px)`;
      paintCat(context, { mood: happy ? "happy" : sitting ? "sit" : "walk", frame });
    }, STEP_MS);
    return () => view.clearInterval(timer);
  }, [view]);
  return (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={-1}
      aria-label={gt`Pet the cat`}
      // Petting must not take the cursor out of the message.
      onMouseDown={(event) => event.preventDefault()}
      className="absolute bottom-0 left-0 z-10 cursor-pointer outline-none"
      style={{ transform: `translateX(-${CAT_WIDTH * CELL}px)` }}
      onClick={() => {
        pettedRef.current = view.performance.now();
      }}
    >
      <canvas
        ref={canvasRef}
        width={CAT_WIDTH}
        height={CAT_HEIGHT}
        data-pixel-cat
        style={{ width: CAT_WIDTH * CELL, height: CAT_HEIGHT * CELL }}
      />
    </button>
  );
}
