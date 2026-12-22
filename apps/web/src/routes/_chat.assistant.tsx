import { createFileRoute } from "@tanstack/react-router";

import { AssistantPage } from "../components/assistant/AssistantPage";

function AssistantRoute() {
  const { with: assistantId } = Route.useSearch();
  return <AssistantPage assistantId={assistantId} />;
}

export const Route = createFileRoute("/_chat/assistant")({
  validateSearch: (raw: Record<string, unknown>): { with?: string } =>
    typeof raw.with === "string" ? { with: raw.with } : {},
  component: AssistantRoute,
});
