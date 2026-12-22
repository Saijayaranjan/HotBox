import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import type { OrchestrationV2ContextBreakdown } from "@t3tools/contracts";

export type ContextCategory = OrchestrationV2ContextBreakdown["categories"][number];

const NO_ITEMS = { itemCount: 0, items: [] } as const;

/** The categories an agent's totals still support when it does not break its context down. */
export function categoriesFromTotals(usage: ContextWindowSnapshot): ReadonlyArray<ContextCategory> {
  const input = usage.inputTokens ?? 0;
  const cached = Math.min(input, usage.cachedInputTokens ?? 0);
  const parts =
    input > 0
      ? [
          { id: "cached", label: "", tokens: cached },
          { id: "fresh", label: "", tokens: input - cached },
          { id: "output", label: "", tokens: Math.max(0, usage.usedTokens - input) },
        ]
      : [{ id: "used", label: "", tokens: usage.usedTokens }];
  return [
    ...parts
      .filter((part) => part.tokens > 0)
      .map((part) => ({ ...part, kind: "used" as const, ...NO_ITEMS })),
    ...(usage.maxTokens == null
      ? []
      : [
          {
            id: "free_space",
            label: "",
            tokens: Math.max(0, usage.maxTokens - usage.usedTokens),
            kind: "free" as const,
            ...NO_ITEMS,
          },
        ]),
  ];
}

const COLORS: Readonly<Record<string, string>> = {
  messages: "#9d7bff",
  cached: "#9d7bff",
  used: "#9d7bff",
  system_tools: "#ff8a5c",
  output: "#ff8a5c",
  mcp_tools: "#35c98d",
  fresh: "#35c98d",
  memory_files: "#f5c14e",
  skills: "#4ea8ff",
  mcp_instructions: "#2ec4c9",
  custom_agents: "#ff6fa8",
  system_prompt: "#8f94a3",
  free_space: "color-mix(in srgb, var(--foreground) 12%, transparent)",
};

/** Each category keeps its color wherever it is drawn. */
export function contextColor(id: string): string {
  return COLORS[id] ?? "color-mix(in srgb, var(--foreground) 32%, transparent)";
}
