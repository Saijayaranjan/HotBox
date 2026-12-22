import type { SDKControlGetContextUsageResponse } from "@anthropic-ai/claude-agent-sdk";
import type { OrchestrationV2ContextBreakdown } from "@t3tools/contracts";

const MAX_ITEMS = 100;

type Item = OrchestrationV2ContextBreakdown["categories"][number]["items"][number];

const count = (tokens: number) => (Number.isFinite(tokens) ? Math.max(0, Math.round(tokens)) : 0);

/** Claude's own `/context` numbers, with each category's contents filed under it. */
export function claudeContextBreakdown(
  usage: SDKControlGetContextUsageResponse,
): OrchestrationV2ContextBreakdown {
  const mcpTools = (loaded: boolean): ReadonlyArray<Item> =>
    usage.mcpTools.filter((tool) => (tool.isLoaded ?? true) === loaded);
  const contents: Partial<Record<string, ReadonlyArray<Item>>> = {
    system_prompt: usage.systemPromptSections,
    system_tools: usage.systemTools,
    system_tools_deferred: usage.deferredBuiltinTools?.filter((tool) => !tool.isLoaded),
    mcp_tools: mcpTools(true),
    mcp_tools_deferred: mcpTools(false),
    mcp_instructions: usage.mcpInstructions?.map(({ serverName, tokens }) => ({
      name: serverName,
      tokens,
    })),
    memory_files: usage.memoryFiles.map(({ path, tokens }) => ({ name: path, tokens })),
    custom_agents: usage.agents.map(({ agentType, tokens }) => ({ name: agentType, tokens })),
    skills: usage.skills?.skillFrontmatter,
  };
  return {
    totalTokens: count(usage.totalTokens),
    maxTokens: count(usage.maxTokens),
    autoCompactThreshold:
      usage.isAutoCompactEnabled && usage.autoCompactThreshold !== undefined
        ? count(usage.autoCompactThreshold)
        : null,
    categories: usage.categories.map((category) => {
      const items = contents[category.id ?? ""] ?? [];
      return {
        id: category.id ?? category.name,
        label: category.name,
        tokens: count(category.tokens),
        kind: category.kind,
        itemCount: items.length,
        items: items
          .map(({ name, tokens }) => ({ name, tokens: count(tokens) }))
          .toSorted((left, right) => right.tokens - left.tokens)
          .slice(0, MAX_ITEMS),
      };
    }),
  };
}
