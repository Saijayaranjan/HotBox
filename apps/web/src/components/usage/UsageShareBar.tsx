import { formatPercent } from "@t3tools/shared/usageFormat";
import { useLocale, useMessages, type Msg } from "gt-react";
import type { ReactNode } from "react";
import { PixelBar } from "../PixelBar";
import { SharedTooltipTrigger } from "../ui/shared-tooltip";

export interface ShareSegment {
  readonly label: string | Msg;
  readonly value: number;
  readonly color: string;
}

export function UsageShareBar({
  label,
  segments,
  format,
  aside,
}: {
  readonly label: string;
  readonly segments: readonly ShareSegment[];
  readonly format: (value: number) => string;
  readonly aside?: ReactNode;
}) {
  const m = useMessages();
  const locale = useLocale();
  const visible = segments.filter((segment) => segment.value > 0);
  const total = visible.reduce((sum, segment) => sum + segment.value, 0);
  if (total <= 0) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium text-foreground">{label}</h3>
        {aside}
      </div>
      {/* The legend below carries every figure; the bar's tooltips are pointer-only. */}
      <div aria-hidden className="flex h-3 gap-0.5">
        {visible.map((segment, index) => (
          <SharedTooltipTrigger
            key={m(segment.label)}
            render={
              <div
                className="h-full min-w-1"
                // Grow by percent share: flex-grow values summing under 1 leave part of the track empty.
                style={{ flex: `${(segment.value / total) * 100} 1 0` }}
              />
            }
            label={
              <>
                {m(segment.label)} · {format(segment.value)} ·{" "}
                {formatPercent(segment.value / total, undefined, locale)}
              </>
            }
          >
            <PixelBar parts={[{ color: segment.color, share: 1 }]} delay={index * 90} />
          </SharedTooltipTrigger>
        ))}
      </div>
      <ul aria-label={label} className="flex flex-col text-sm">
        {visible.map((segment) => (
          <li
            key={m(segment.label)}
            className="flex items-center gap-2 border-b border-border/40 py-1.5 last:border-0"
          >
            <span
              aria-hidden
              className="size-2.5 shrink-0"
              style={{ backgroundColor: segment.color }}
            />
            <span className="text-muted-foreground">{m(segment.label)}</span>
            <span className="ms-auto text-foreground tabular-nums">{format(segment.value)}</span>
            <span className="w-14 text-end text-muted-foreground tabular-nums">
              {formatPercent(segment.value / total, undefined, locale)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
