import type { ServerProviderUsageWindow } from "@t3tools/contracts";
import { formatDuration } from "@t3tools/shared/usageLimitsCopy";
import { useGT, useMessages } from "gt-react";

import { PixelBar } from "../PixelBar";

/** Plan limits as quiet rows: what it is and when it resets, the share used, and one thin bar. */
export function UsageMeters({
  windows,
  now,
  startIndex = 0,
}: {
  readonly windows: ReadonlyArray<ServerProviderUsageWindow>;
  readonly now: number;
  /** Continues the fill animation's order across accounts. */
  readonly startIndex?: number;
}) {
  const gt = useGT();
  const m = useMessages();
  return (
    <ul className="flex flex-col gap-3">
      {windows.map((window, index) => {
        const used = Math.round(Math.min(100, Math.max(0, window.usedPercent)));
        const resetsIn = window.resetsAt === undefined ? NaN : Date.parse(window.resetsAt) - now;
        return (
          <li key={`${window.kind}:${window.id}`} className="flex flex-col gap-1.5">
            <div className="flex items-baseline gap-2 text-sm">
              <span className="shrink-0 text-foreground">{window.label}</span>
              {resetsIn > 0 ? (
                <span className="min-w-0 truncate text-muted-foreground text-xs">
                  {gt`Resets in ${{ time: formatDuration(resetsIn, m) }}`}
                </span>
              ) : null}
              <span className="ms-auto shrink-0 text-muted-foreground tabular-nums">
                {gt`${{ used }}% used`}
              </span>
            </div>
            <div
              role="meter"
              aria-label={window.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={used}
              data-pixel-bar
            >
              <PixelBar
                parts={[
                  {
                    color:
                      used >= 90 ? "var(--destructive)" : used >= 80 ? "var(--warning)" : "#9d7bff",
                    share: used / 100,
                  },
                ]}
                delay={(startIndex + index) * 70}
                lively
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
