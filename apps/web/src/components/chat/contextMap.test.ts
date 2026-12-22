import { describe, expect, it } from "vite-plus/test";

import { categoriesFromTotals } from "./contextMap";

describe("categoriesFromTotals", () => {
  it("splits what an agent without a breakdown reports", () => {
    const usage = {
      usedTokens: 50_000,
      maxTokens: 200_000,
      inputTokens: 45_000,
      cachedInputTokens: 40_000,
    } as Parameters<typeof categoriesFromTotals>[0];
    expect(categoriesFromTotals(usage).map(({ id, tokens }) => [id, tokens])).toEqual([
      ["cached", 40_000],
      ["fresh", 5_000],
      ["output", 5_000],
      ["free_space", 150_000],
    ]);
  });
});
