import type { SDKControlGetContextUsageResponse } from "@anthropic-ai/claude-agent-sdk";
import { expect, it } from "vite-plus/test";

import { claudeContextBreakdown } from "./claudeContextBreakdown.ts";

it("files loaded and deferred tools under their own categories, largest first", () => {
  const usage = {
    categories: [
      { id: "mcp_tools", name: "MCP tools", tokens: 30.4, color: "", kind: "used" },
      { id: "mcp_tools_deferred", name: "MCP tools", tokens: 5, color: "", kind: "deferred" },
      { name: "Something new", tokens: 2, color: "", kind: "used" },
    ],
    totalTokens: 32,
    maxTokens: 100,
    mcpTools: [
      { name: "small", serverName: "a", tokens: 10 },
      { name: "large", serverName: "a", tokens: 20, isLoaded: true },
      { name: "later", serverName: "a", tokens: 5, isLoaded: false },
    ],
    memoryFiles: [],
    agents: [],
    autoCompactThreshold: 67,
    isAutoCompactEnabled: false,
  } as unknown as SDKControlGetContextUsageResponse;
  const breakdown = claudeContextBreakdown(usage);
  expect(breakdown.autoCompactThreshold).toBeNull();
  expect(breakdown.categories).toEqual([
    {
      id: "mcp_tools",
      label: "MCP tools",
      tokens: 30,
      kind: "used",
      itemCount: 2,
      items: [
        { name: "large", tokens: 20 },
        { name: "small", tokens: 10 },
      ],
    },
    {
      id: "mcp_tools_deferred",
      label: "MCP tools",
      tokens: 5,
      kind: "deferred",
      itemCount: 1,
      items: [{ name: "later", tokens: 5 }],
    },
    {
      id: "Something new",
      label: "Something new",
      tokens: 2,
      kind: "used",
      itemCount: 0,
      items: [],
    },
  ]);
});
