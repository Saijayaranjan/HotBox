import { useEffect, useRef } from "react";

import { useOwnerWindow } from "../../lib/ownerWindow";
import { FIRE_SIZE, paintSendFire } from "./sendFire";

const FRAME_MS = 1000 / 16;
/** About a sentence burns at full height, and the first few letters count most. */
const FULL_LENGTH = 70;

/** Fire for the send button. It glows while there is nothing to send and grows with the message. */
export function SendFireCanvas({ lit }: { readonly lit: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const litRef = useRef(lit);
  const view = useOwnerWindow();
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- tells the running canvas animation whether there is something to send
  useEffect(() => {
    litRef.current = lit;
  }, [lit]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- burns on a canvas, reading the message length from the editor beside it
  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const button = canvas.closest("button");
    let heat = 0;
    let frame = 0;
    let length = 0;
    const burn = () => {
      // Nobody watches a window behind another one.
      if (view.document.hidden || !view.document.hasFocus()) return;
      // The text only matters to the eye here, so a few reads a second are enough.
      if (frame++ % 4 === 0) {
        // Looked up each time, since the editor can be replaced while the button stays.
        const composer = canvas.closest("form, [data-chat-composer-main-surface]");
        length = composer?.querySelector('[contenteditable="true"]')?.textContent?.length ?? 0;
      }
      const goal = litRef.current
        ? 0.22 +
          0.78 * Math.min(1, length / FULL_LENGTH) ** 0.7 +
          (button?.matches(":hover") ? 0.2 : 0)
        : 0;
      heat += (Math.min(1, goal) - heat) * 0.2;
      paintSendFire(context, heat, frame * (FRAME_MS / 1000));
    };
    paintSendFire(context, 0, 0);
    if (view.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = view.setInterval(burn, FRAME_MS);
    return () => view.clearInterval(timer);
  }, [view]);
  return <canvas ref={ref} width={FIRE_SIZE} height={FIRE_SIZE} aria-hidden />;
}
