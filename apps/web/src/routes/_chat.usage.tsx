import { createFileRoute } from "@tanstack/react-router";

import { useShownThreadRouteTarget } from "../hooks/useShownThreadRouteTarget";
import { ActiveUsageAccount } from "../components/usage/ActiveUsageAccount";
import { useThreadModelSelection } from "../state/entities";
import { UsagePage } from "../components/usage/UsagePage";

export const Route = createFileRoute("/_chat/usage")({
  component: UsageRoute,
});

function UsageRoute() {
  const { shownTarget } = useShownThreadRouteTarget();
  const thread = shownTarget?.kind === "server" ? shownTarget.threadRef : null;
  const selection = useThreadModelSelection(thread);
  const active =
    thread && selection
      ? { environmentId: thread.environmentId, instanceId: selection.instanceId }
      : null;
  return (
    <ActiveUsageAccount value={active}>
      <UsagePage />
    </ActiveUsageAccount>
  );
}
