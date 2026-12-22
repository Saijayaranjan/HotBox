import type { OrchestrationV2ProjectedTurnItem } from "@t3tools/contracts";

/** Long enough for a working conversation, short enough for every assistant's message box. */
export const ASSISTANT_CONTEXT_MAX_LENGTH = 24_000;

/**
 * The thread as a message for another assistant: the first request, then as many of the latest
 * messages as fit. Returns null when nothing has been said yet.
 */
export function buildAssistantContext(input: {
  readonly title: string;
  readonly items: ReadonlyArray<OrchestrationV2ProjectedTurnItem>;
  readonly maxLength?: number;
}): string | null {
  const messages = input.items.flatMap(({ item }) => {
    if (item.type !== "user_message" && item.type !== "assistant_message") return [];
    const text = item.text.trim();
    if (!text) return [];
    return [`${item.type === "user_message" ? "User" : "Agent"}:\n${text}`];
  });
  const [first, ...rest] = messages;
  if (first === undefined) return null;

  const intro = `Context from my coding thread "${input.title}". Read it, then wait for my question.`;
  const maxLength = input.maxLength ?? ASSISTANT_CONTEXT_MAX_LENGTH;
  const opening = first.slice(0, Math.floor(maxLength / 4));
  const recent: string[] = [];
  let room = maxLength - intro.length - opening.length;
  for (const message of rest.toReversed()) {
    if (message.length > room) {
      if (recent.length === 0) recent.unshift(message.slice(0, Math.max(0, room)));
      break;
    }
    recent.unshift(message);
    room -= message.length;
  }
  const omitted = rest.length - recent.length;
  return [
    intro,
    opening,
    ...(omitted > 0 ? [`[${omitted} earlier messages left out]`] : []),
    ...recent,
  ].join("\n\n");
}

/** Quotes text from an assistant below whatever the draft already holds. */
export function appendAssistantQuote(draft: string, assistantName: string, text: string): string {
  const quote = `From ${assistantName}:\n${text
    .trim()
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n")}\n\n`;
  return draft.trim() ? `${draft.trimEnd()}\n\n${quote}` : quote;
}
