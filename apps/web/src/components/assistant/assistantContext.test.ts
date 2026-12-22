import type { OrchestrationV2ProjectedTurnItem } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { appendAssistantQuote, buildAssistantContext } from "./assistantContext";

const message = (type: "user_message" | "assistant_message" | "reasoning", text: string) =>
  ({ item: { type, text } }) as unknown as OrchestrationV2ProjectedTurnItem;

describe("assistant context", () => {
  it("keeps the first request and the newest messages, and leaves out private activity", () => {
    const context = buildAssistantContext({
      title: "Fix login",
      maxLength: 200,
      items: [
        message("user_message", "Fix the login bug"),
        message("reasoning", "private thinking"),
        message("assistant_message", "x".repeat(150)),
        message("user_message", "Now add a test"),
      ],
    });
    expect(context).toContain("Fix the login bug");
    expect(context).toContain("Now add a test");
    expect(context).toContain("[1 earlier messages left out]");
    expect(context).not.toContain("private thinking");
    expect(buildAssistantContext({ title: "Empty", items: [] })).toBeNull();
  });

  it("adds a quote without losing the draft", () => {
    expect(appendAssistantQuote("My note", "ChatGPT", "one\ntwo")).toBe(
      "My note\n\nFrom ChatGPT:\n> one\n> two\n\n",
    );
  });
});
