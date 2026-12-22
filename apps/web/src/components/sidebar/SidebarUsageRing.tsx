import { useAtomValue } from "@effect/atom-react";
import type { EnvironmentId } from "@t3tools/contracts";
import { providersWithLimits } from "@t3tools/shared/usageLimits";
import { limitsNotice } from "@t3tools/shared/usageLimitsCopy";
import { useNavigate } from "@tanstack/react-router";
import { T, useGT, useMessages } from "gt-react";
import { ChevronRightIcon } from "lucide-react";

import { useNowMinute } from "../../hooks/useNowMinute";
import { useThreadRouteRef } from "../../hooks/useThreadRouteTarget";
import { useThreadModelSelection } from "../../state/entities";
import { usePrimaryEnvironmentId } from "../../state/environments";
import { EMPTY_SERVER_PROVIDERS, serverEnvironment } from "../../state/server";
import { ProviderInstanceIcon } from "../chat/ProviderInstanceIcon";
import { providerClients } from "../settings/providerDriverMeta";
import { Button } from "../ui/button";
import { Popover, PopoverPopup, PopoverTrigger } from "../ui/popover";
import { ActiveAccountBadge } from "../usage/ActiveUsageAccount";
import { UsageMeters } from "../usage/UsageMeters";

const RADIUS = 6.5;
const LENGTH = 2 * Math.PI * RADIUS;

/** The open thread's plan usage as a ring; every signed-in account's limits sit behind it. */
export function SidebarUsageRing() {
  const primaryEnvironmentId = usePrimaryEnvironmentId();
  const routeRef = useThreadRouteRef();
  const environmentId = routeRef?.environmentId ?? primaryEnvironmentId;
  return environmentId === null ? null : <UsageRing environmentId={environmentId} />;
}

function UsageRing({ environmentId }: { readonly environmentId: EnvironmentId }) {
  const gt = useGT();
  const m = useMessages();
  const navigate = useNavigate();
  const selection = useThreadModelSelection(useThreadRouteRef());
  const providers = providersWithLimits(
    useAtomValue(serverEnvironment.providersValueAtom(environmentId)) ?? EMPTY_SERVER_PROVIDERS,
  );
  const now = Date.parse(`${useNowMinute()}:00Z`);
  const current =
    providers.find((provider) => provider.instanceId === selection?.instanceId) ?? providers[0];
  const used = Math.round(
    Math.min(
      100,
      Math.max(0, ...(current?.usageLimits?.windows ?? []).map((window) => window.usedPercent)),
    ),
  );
  const accounts = providers.map((provider, position) => ({
    provider,
    startIndex: providers
      .slice(0, position)
      .reduce((rows, { usageLimits }) => rows + (usageLimits?.windows.length ?? 0), 0),
  }));
  const tone = used >= 90 ? "full" : used >= 80 ? "high" : undefined;
  return (
    <Popover>
      <PopoverTrigger
        render={<Button size="icon-sm" variant="ghost" aria-label={gt`Usage: ${{ used }}% used`} />}
      >
        <svg
          viewBox="0 0 16 16"
          fill="none"
          strokeWidth="2"
          data-usage-ring
          data-tone={tone}
          aria-hidden
        >
          <circle cx="8" cy="8" r={RADIUS} />
          <circle
            cx="8"
            cy="8"
            r={RADIUS}
            stroke="currentColor"
            strokeLinecap="round"
            strokeDasharray={LENGTH}
            strokeDashoffset={LENGTH * (1 - used / 100)}
          />
        </svg>
      </PopoverTrigger>
      <PopoverPopup side="top" align="start" className="w-84">
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-medium text-sm">
              <T>Plan usage</T>
            </h2>
            <Button size="xs" variant="ghost-muted" onClick={() => void navigate({ to: "/usage" })}>
              {gt({ context: "opens the full usage page" })`Details`}
              <ChevronRightIcon aria-hidden />
            </Button>
          </div>
          {accounts.map(({ provider, startIndex }) => {
            const active = provider.instanceId === selection?.instanceId;
            const name =
              provider.displayName?.trim() ||
              (providerClients.get(provider.driver)?.label ?? provider.driver);
            const notice = limitsNotice(provider.usageLimits!, m);
            return (
              <section
                key={provider.instanceId}
                aria-current={active || undefined}
                className="flex flex-col gap-2.5 rounded-md aria-[current=true]:bg-success/5 aria-[current=true]:ring-1 aria-[current=true]:ring-success/40 aria-[current=true]:-mx-2 aria-[current=true]:-my-1.5 aria-[current=true]:px-2 aria-[current=true]:py-1.5"
              >
                <h3 className="flex items-center gap-2 text-muted-foreground text-xs">
                  <ProviderInstanceIcon
                    driverKind={provider.driver}
                    displayName={name}
                    iconClassName="size-3.5"
                  />
                  <span dir="auto" className="truncate">
                    {name}
                  </span>
                  {active && <ActiveAccountBadge />}
                </h3>
                {notice ? (
                  <p className="text-muted-foreground text-xs">{notice}</p>
                ) : (
                  <UsageMeters
                    windows={provider.usageLimits!.windows}
                    now={now}
                    startIndex={startIndex}
                  />
                )}
              </section>
            );
          })}
          {accounts.length === 0 ? (
            <p className="text-muted-foreground text-xs">
              <T>No plan limits to show yet.</T>
            </p>
          ) : null}
        </div>
      </PopoverPopup>
    </Popover>
  );
}
