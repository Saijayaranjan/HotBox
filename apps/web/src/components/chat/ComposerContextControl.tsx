import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import type {
  OrchestrationV2ContextBreakdown,
  OrchestrationV2GetContextBreakdownResult,
  ProviderInstanceId,
  ScopedThreadRef,
} from "@t3tools/contracts";
import { T, msg, useGT, useMessages } from "gt-react";
import { ChevronRightIcon } from "lucide-react";
import { type ReactNode, useState } from "react";

import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { cn } from "../../lib/utils";
import { orchestrationEnvironment } from "../../state/orchestration";
import { useEnvironmentQuery } from "../../state/query";
import { Button } from "../ui/button";
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from "../ui/collapsible";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { PixelBar } from "../PixelBar";
import { AutoCompactSelect } from "./AutoCompactSelect";
import { ComposerControl, type ComposerControlSize } from "./ComposerControl";
import { formatContextWindowCompactionMessage } from "./compaction.logic";
import { categoriesFromTotals, contextColor, type ContextCategory } from "./contextMap";

const PILL_CELLS = 6;

const CATEGORY_LABELS: Partial<Record<string, string>> = {
  messages: msg("Messages"),
  system_prompt: msg("System prompt"),
  system_tools: msg("System tools"),
  system_tools_deferred: msg("System tools"),
  mcp_tools: msg("MCP tools"),
  mcp_tools_deferred: msg("MCP tools"),
  mcp_instructions: msg("MCP server instructions"),
  custom_agents: msg("Custom agents"),
  memory_files: msg("Memory files"),
  skills: msg("Skills"),
  autocompact_buffer: msg("Kept for compacting"),
  compact_buffer: msg("Kept for compacting"),
  free_space: msg("Free space"),
  cached: msg("Cached from before"),
  fresh: msg("New this turn"),
  output: msg("Latest reply"),
  used: msg("Used"),
};

interface ContextControlProps {
  readonly threadRef: ScopedThreadRef;
  readonly instanceId: ProviderInstanceId;
  readonly usage: ContextWindowSnapshot;
  readonly compactDisabled: boolean;
  readonly onCompact: () => void;
}

/** How full the context window is, as a small pixel gauge; what fills it sits behind it. */
export function ComposerContextControl({
  size,
  ...props
}: ContextControlProps & { readonly size: ComposerControlSize }) {
  const gt = useGT();
  const [open, setOpen] = useState(false);
  const { usage } = props;
  const share = usage.usedPercentage;
  if (share === null) return null;
  const used = Math.round(share);
  const lit = Math.max(1, Math.round((share / 100) * PILL_CELLS));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <ComposerControl
            size={size}
            data-context-control
            data-context-tone={used >= 90 ? "full" : used >= 75 ? "high" : undefined}
            aria-label={gt`Context: ${{ used }}% used`}
          />
        }
      >
        <span aria-hidden data-context-gauge>
          {Array.from({ length: PILL_CELLS }, (_, index) => (
            <span key={index} data-lit={index < lit ? "" : undefined} />
          ))}
        </span>
      </PopoverTrigger>
      <PopoverPopup side="top" align="end" className="w-88">
        <ContextDetails {...props} used={used} onClose={() => setOpen(false)} />
      </PopoverPopup>
    </Popover>
  );
}

function ContextDetails({
  threadRef,
  instanceId,
  onCompact,
  onClose,
  ...panel
}: ContextControlProps & { readonly used: number; readonly onClose: () => void }) {
  const query = useEnvironmentQuery<OrchestrationV2GetContextBreakdownResult, unknown>(
    orchestrationEnvironment.contextBreakdown({
      environmentId: threadRef.environmentId,
      input: { threadId: threadRef.threadId },
    }),
  );
  return (
    <ContextPanel
      {...panel}
      breakdown={query.data?.breakdown ?? null}
      pending={query.isPending}
      autoCompact={
        <AutoCompactSelect
          environmentId={threadRef.environmentId}
          instanceId={instanceId}
          maxTokens={panel.usage.maxTokens ?? 0}
          // Saving restarts the account's agent, which must not cut a turn short.
          disabled={panel.compactDisabled}
        />
      }
      onCompact={() => {
        onClose();
        onCompact();
      }}
    />
  );
}

/** The popup's contents. Without a breakdown it shows what the agent's totals still say. */
export function ContextPanel({
  usage,
  used,
  breakdown,
  pending,
  autoCompact,
  compactDisabled,
  onCompact,
}: Omit<ContextControlProps, "threadRef" | "instanceId"> & {
  readonly used: number;
  readonly breakdown: OrchestrationV2ContextBreakdown | null;
  readonly pending: boolean;
  readonly autoCompact?: ReactNode;
}) {
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const [pointedAt, setPointedAt] = useState<string | null>(null);
  const categories = breakdown?.categories ?? categoriesFromTotals(usage);
  const maxTokens = breakdown?.maxTokens || (usage.maxTokens ?? 0);
  const usedTokens = breakdown?.totalTokens ?? usage.usedTokens;
  const usedShare = breakdown && maxTokens > 0 ? Math.round((usedTokens / maxTokens) * 100) : used;
  const rank = { used: 0, buffer: 1, free: 2, deferred: 3 };
  const rows = categories
    .filter((category) => category.tokens > 0)
    .toSorted((left, right) => rank[left.kind] - rank[right.kind] || right.tokens - left.tokens);
  const deferred = rows.filter((category) => category.kind === "deferred");
  const sumOf = (kind: ContextCategory["kind"]) =>
    categories.reduce((sum, category) => sum + (category.kind === kind ? category.tokens : 0), 0);
  const total = sumOf("used") + sumOf("free") + sumOf("buffer");
  const barParts = rows.filter((category) => category.kind === "used");
  const threshold = breakdown ? breakdown.autoCompactThreshold : usage.autoCompactThreshold;
  const row = (category: ContextCategory) => (
    <ContextRow
      key={category.id}
      category={category}
      maxTokens={maxTokens}
      onPoint={(pointed) => setPointedAt(pointed ? category.id : null)}
    />
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-medium text-sm">
          <T>Context</T>
        </h2>
        <Button size="xs" variant="ghost-muted" disabled={compactDisabled} onClick={onCompact}>
          {gt({ context: "summarizes the conversation to free up context" })`Compact now`}
        </Button>
      </div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-medium text-2xl text-foreground tabular-nums">
          {gt`${{ used: usedShare }}%`}
          <span className="ms-1.5 font-normal text-muted-foreground text-sm">
            {gt({ context: "after a percentage" })`used`}
          </span>
        </span>
        <span className="text-muted-foreground text-sm tabular-nums">
          {formatContextWindowTokens(usedTokens, locale)} /{" "}
          {formatContextWindowTokens(maxTokens, locale)}
        </span>
      </div>
      <div
        role="meter"
        aria-label={gt`Context used`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={usedShare}
        data-context-map
        data-pointed={pointedAt === null ? undefined : ""}
      >
        <PixelBar
          // A new key replays the fill once the agent's own numbers arrive.
          key={breakdown ? "breakdown" : "totals"}
          cell={4}
          lively
          parts={barParts.map((category) => ({
            color: contextColor(category.id),
            share: total > 0 ? category.tokens / total : 0,
            dim: pointedAt !== null && pointedAt !== category.id,
          }))}
          reserve={total > 0 ? sumOf("buffer") / total : 0}
        />
      </div>
      {autoCompact}
      <div className="flex max-h-80 flex-col overflow-y-auto *:shrink-0">
        {rows.filter((category) => category.kind !== "deferred").map(row)}
        {deferred.length > 0 ? (
          <>
            <p className="mt-2 mb-1 text-muted-foreground/80 text-xs">
              <T>Outside the window until needed</T>
            </p>
            {deferred.map(row)}
          </>
        ) : null}
      </div>
      <p className="text-muted-foreground text-xs">
        {breakdown === null && !pending ? (
          <>
            {gt`Only totals for now. Claude shows the full breakdown while it runs; Codex shares totals only.`}{" "}
          </>
        ) : null}
        {formatContextWindowCompactionMessage(threshold, m, locale)}
      </p>
    </div>
  );
}

function ContextRow({
  category,
  maxTokens,
  onPoint,
}: {
  readonly category: ContextCategory;
  readonly maxTokens: number;
  readonly onPoint: (pointed: boolean) => void;
}) {
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const known = CATEGORY_LABELS[category.id];
  const share = maxTokens > 0 ? category.tokens / maxTokens : 0;
  const percent = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
  }).format(share);
  const hidden = category.itemCount - category.items.length;
  const line = (
    <>
      <span
        aria-hidden
        data-context-swatch
        style={{ backgroundColor: contextColor(category.id) }}
      />
      <span
        className={cn(
          "truncate",
          category.kind === "used" ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {known ? m(known) : category.label}
      </span>
      {category.items.length > 0 ? (
        <span className="flex shrink-0 items-center gap-0.5 text-muted-foreground/80 text-xs tabular-nums">
          {category.itemCount}
          <ChevronRightIcon
            aria-hidden
            className="size-3 transition-transform group-aria-expanded/context-row:rotate-90 motion-reduce:transition-none rtl:group-aria-[expanded=false]/context-row:rotate-180"
          />
        </span>
      ) : null}
      <span className="ms-auto shrink-0 text-muted-foreground tabular-nums">
        {formatContextWindowTokens(category.tokens, locale)}
      </span>
      <span className="w-12 shrink-0 text-end text-foreground tabular-nums">
        {category.kind === "deferred" ? "" : percent}
      </span>
    </>
  );
  const className = "flex h-7 w-full items-center gap-2 rounded-md px-1.5 text-sm";
  const pointing = {
    onPointerEnter: () => onPoint(true),
    onPointerLeave: () => onPoint(false),
  };
  if (category.items.length === 0) {
    return (
      <div className={cn(className, "hover:bg-foreground/5")} {...pointing}>
        {line}
      </div>
    );
  }
  return (
    <Collapsible>
      <CollapsibleTrigger
        className={cn(
          className,
          "group/context-row cursor-pointer outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
        )}
        {...pointing}
      >
        {line}
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <ul className="ms-6 flex flex-col gap-1 py-1 pe-1.5 text-muted-foreground text-xs">
          {category.items.map((item) => (
            <li key={item.name} className="flex items-baseline justify-between gap-3">
              <span dir="auto" className="truncate">
                {category.id === "memory_files"
                  ? item.name.split(/[\\/]/).slice(-2).join("/")
                  : item.name}
              </span>
              <span className="shrink-0 tabular-nums">
                {formatContextWindowTokens(item.tokens, locale)}
              </span>
            </li>
          ))}
          {hidden > 0 ? <li>{gt`and ${{ count: hidden }} more`}</li> : null}
        </ul>
      </CollapsiblePanel>
    </Collapsible>
  );
}
