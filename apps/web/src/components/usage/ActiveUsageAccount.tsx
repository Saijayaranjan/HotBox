import type { EnvironmentId, ProviderInstanceId } from "@t3tools/contracts";
import { T } from "gt-react";
import { createContext } from "react";

export const ActiveUsageAccount = createContext<{
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
} | null>(null);

export function ActiveAccountBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-1.5 py-0.5 text-2xs font-medium text-foreground">
      <span aria-hidden className="size-1.5 rounded-full bg-success" />
      <T>Active</T>
    </span>
  );
}
