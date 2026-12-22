import type { ContextWindowSnapshot } from "@t3tools/client-runtime/state/context-window";
import type { OrchestrationV2ContextBreakdown } from "@t3tools/contracts";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import "~/index.css";

import { render } from "../../../test/render";
import { ContextPanel } from "./ComposerContextControl";

type Category = OrchestrationV2ContextBreakdown["categories"][number];
const category = (
  id: string,
  tokens: number,
  kind: Category["kind"] = "used",
  items: Category["items"] = [],
): Category => ({ id, label: id, tokens, kind, itemCount: items.length, items });

const breakdown: OrchestrationV2ContextBreakdown = {
  totalTokens: 207_000,
  maxTokens: 1_000_000,
  autoCompactThreshold: 967_000,
  categories: [
    category("system_prompt", 13_100),
    category("system_tools", 27_000),
    category("mcp_tools", 17_600, "used", [{ name: "mcp__docs__search", tokens: 1_200 }]),
    category("memory_files", 13_200, "used", [
      { name: "/Users/someone/project/CLAUDE.md", tokens: 9_000 },
    ]),
    category("skills", 9_900),
    category("mcp_instructions", 7_500),
    category("custom_agents", 2_400),
    category("messages", 116_300),
    category("autocompact_buffer", 33_000, "buffer"),
    category("free_space", 760_000, "free"),
    category("mcp_tools_deferred", 587_800, "deferred"),
  ],
};

const usage = {
  usedTokens: 207_000,
  maxTokens: 1_000_000,
  usedPercentage: 20.7,
  inputTokens: 205_000,
  cachedInputTokens: 180_000,
  autoCompactThreshold: null,
} as ContextWindowSnapshot;

it("shows what fills the window, opens a category and lights it on the map", async () => {
  let compactions = 0;
  await using _screen = await render(
    <ContextPanel
      usage={usage}
      used={21}
      breakdown={breakdown}
      pending={false}
      compactDisabled={false}
      onCompact={() => {
        compactions += 1;
      }}
    />,
    { router: false },
  );
  const map = page.getByRole("meter", { name: "Context used" });
  await expect.element(map).toHaveAttribute("aria-valuenow", "21");
  await expect.element(page.getByText("Outside the window until needed")).toBeInTheDocument();

  const memory = page.getByRole("button", { name: /Memory files/ });
  await memory.hover();
  await expect.element(map).toHaveAttribute("data-pointed");
  await memory.click();
  await expect.element(page.getByText("project/CLAUDE.md")).toBeInTheDocument();

  await page.getByRole("button", { name: "Compact now" }).click();
  expect(compactions).toBe(1);
});

it("falls back to totals for an agent without a breakdown", async () => {
  await using _screen = await render(
    <ContextPanel
      usage={usage}
      used={21}
      breakdown={null}
      pending={false}
      compactDisabled
      onCompact={() => {}}
    />,
    { router: false },
  );
  await expect.element(page.getByText("Cached from before")).toBeInTheDocument();
  await expect.element(page.getByText(/Codex shares totals only/)).toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Compact now" })).toBeDisabled();
});
