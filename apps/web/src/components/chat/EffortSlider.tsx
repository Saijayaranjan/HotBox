import { useGT } from "gt-react";
import { type CSSProperties, useRef, useState } from "react";

import { cn } from "~/lib/utils";
import { EffortPixelBand } from "./EffortPixelBand";

export interface EffortChoice {
  readonly id: string;
  readonly label: string;
  readonly description?: string | undefined;
  readonly isDefault?: boolean | undefined;
}

/** Half the knob, so the first and last stops leave it flush with the ends of the track. */
const KNOB_INSET = 13;

/** Where a stop sits along the track. */
function stopAt(position: number, count: number): string {
  const share = Math.max(0, position) / Math.max(1, count - 1);
  return `calc(${KNOB_INSET}px + ${share} * (100% - ${KNOB_INSET * 2}px))`;
}

/** Reasoning levels on one track: click or drag to a stop, or step with Left and Right. */
export function EffortSlider(props: {
  label: string;
  choices: ReadonlyArray<EffortChoice>;
  value: string;
  locked: boolean;
  onPick: (id: string) => void;
}) {
  const gt = useGT();
  const { choices } = props;
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const valueIndex = choices.findIndex((choice) => choice.id === props.value);
  const index = dragIndex ?? valueIndex;
  const current = choices[index];
  const heat = Math.max(0, index) / Math.max(1, choices.length - 1);
  const peak = choices.length > 2 && index === choices.length - 1;
  const style = {
    "--effort-stop": stopAt(index, choices.length),
    "--effort-heat": heat,
  } as CSSProperties;

  const indexAt = (clientX: number) => {
    const track = trackRef.current!;
    const { left, width } = track.getBoundingClientRect();
    const rtl = getComputedStyle(track).direction === "rtl";
    const along = (rtl ? left + width - clientX : clientX - left) - KNOB_INSET;
    const last = choices.length - 1;
    return Math.min(last, Math.max(0, Math.round((along / (width - KNOB_INSET * 2)) * last)));
  };

  return (
    <div
      className="flex flex-col gap-2 px-1"
      data-effort-slider
      data-effort-peak={peak ? "" : undefined}
      style={style}
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-muted-foreground">{props.label}</span>
        <span className="flex min-w-0 items-baseline gap-1.5">
          {current?.isDefault ? (
            <span className="text-muted-foreground/70 text-xs">
              {gt({ context: "marks the default option" })`Default`}
            </span>
          ) : null}
          <span
            key={current?.id}
            data-picker-swap
            data-effort-name
            className="truncate font-medium text-foreground"
          >
            {current?.label}
          </span>
        </span>
      </div>
      <div
        ref={trackRef}
        role="radiogroup"
        aria-label={props.label}
        data-effort-track
        data-dragging={dragIndex === null ? undefined : ""}
        className={cn(
          "relative flex h-7 touch-none select-none items-stretch bg-foreground/[0.08]",
          props.locked ? "opacity-64" : "cursor-pointer",
        )}
        onPointerDown={(event) => {
          if (props.locked || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragIndex(indexAt(event.clientX));
        }}
        onPointerMove={(event) => {
          if (dragIndex !== null) setDragIndex(indexAt(event.clientX));
        }}
        onPointerUp={() => {
          if (dragIndex === null) return;
          setDragIndex(null);
          const picked = choices[dragIndex];
          if (picked && picked.id !== props.value) props.onPick(picked.id);
        }}
        onPointerCancel={() => setDragIndex(null)}
      >
        {index >= 0 ? <span aria-hidden data-effort-fill /> : null}
        {index >= 0 ? <EffortPixelBand heat={heat} inset={KNOB_INSET} /> : null}
        {choices.map((choice, position) => (
          <button
            key={choice.id}
            type="button"
            role="radio"
            aria-checked={choice.id === props.value}
            disabled={props.locked}
            data-effort-row
            data-effort-stop
            data-effort-level={choice.label}
            tabIndex={position === Math.max(0, valueIndex) ? 0 : -1}
            className="group/stop flex-1 cursor-pointer outline-none"
            // The track handles the pointer; this covers the keyboard and assistive technology.
            onClick={(event) => {
              if (event.detail === 0 && choice.id !== props.value) props.onPick(choice.id);
            }}
          >
            <span className="sr-only">{choice.label}</span>
            <span
              aria-hidden
              style={{ insetInlineStart: stopAt(position, choices.length) }}
              className={cn(
                "absolute top-1/2 -ms-0.5 -mt-0.5 size-1 rounded-full bg-foreground/30 transition-opacity group-focus-visible/stop:scale-200",
                // The band covers the stops behind the knob.
                position <= index && "opacity-0",
              )}
            />
          </button>
        ))}
        {index >= 0 ? <span aria-hidden data-effort-thumb /> : null}
      </div>
      <p className="min-h-4 truncate text-muted-foreground text-xs">
        {current?.description ?? (
          <span className="flex justify-between">
            <span>{gt({ context: "low end of the effort slider" })`Faster`}</span>
            <span>{gt({ context: "high end of the effort slider" })`Smarter`}</span>
          </span>
        )}
      </p>
    </div>
  );
}
