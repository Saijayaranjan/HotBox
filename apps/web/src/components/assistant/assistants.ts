import * as Schema from "effect/Schema";

import { getLocalStorageItem, useLocalStorage } from "../../hooks/useLocalStorage";

export const ASSISTANT_PATH = "/assistant";

export const ASSISTANTS = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com/" },
  { id: "claude", name: "Claude", url: "https://claude.ai/new" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com/app" },
  { id: "grok", name: "Grok", url: "https://grok.com/" },
  { id: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai/" },
  { id: "deepseek", name: "DeepSeek", url: "https://chat.deepseek.com/" },
] as const;

export type Assistant = (typeof ASSISTANTS)[number];

const DEFAULT_ASSISTANT_KEY = "t3code:assistant:default";

export function findAssistant(id: string | null | undefined): Assistant {
  return ASSISTANTS.find((assistant) => assistant.id === id) ?? ASSISTANTS[0];
}

export function useDefaultAssistantId() {
  return useLocalStorage(DEFAULT_ASSISTANT_KEY, ASSISTANTS[0].id as string, Schema.String);
}

export function readDefaultAssistantId(): string {
  return getLocalStorageItem(DEFAULT_ASSISTANT_KEY, Schema.String) ?? ASSISTANTS[0].id;
}

/** Only the assistant's own pages are worth reopening; a sign-in page is not. */
export function isAssistantPage(assistant: Assistant, url: string): boolean {
  const page = URL.parse(url);
  return page?.protocol === "https:" && page.host === new URL(assistant.url).host;
}
