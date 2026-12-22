import type { EnvironmentId, ProviderInstanceId } from "@t3tools/contracts";
import { T, msg, useGT, useMessages } from "gt-react";

import {
  useEnvironmentSettings,
  usePersistEnvironmentProviderInstanceMutation,
} from "../../hooks/useSettings";
import { useFormattingLocale } from "../../i18n/I18nProvider";
import { formatContextWindowTokens } from "../../lib/contextWindow";
import { buildProviderInstanceUpdatePatch } from "../settings/SettingsPanels.logic";
import { Select, SelectItem, SelectPopup, SelectTrigger, SelectValue } from "../ui/select";
import { toastManager } from "../ui/toast";

const LIMITS = [100_000, 150_000, 200_000, 300_000, 400_000, 500_000, 750_000];
const DEFAULT = "default";
/** The setting each agent keeps its limit in. */
const LIMIT_SETTING: Partial<Record<string, string>> = {
  claudeAgent: "autoCompactWindow",
  codex: "autoCompactLimit",
};
const AGENT_DEFAULT = msg("Default");

/** When the account summarizes older messages. It is the same setting as in Accounts & models. */
export function AutoCompactSelect({
  environmentId,
  instanceId,
  maxTokens,
  disabled,
}: {
  readonly environmentId: EnvironmentId;
  readonly instanceId: ProviderInstanceId;
  readonly maxTokens: number;
  readonly disabled: boolean;
}) {
  const gt = useGT();
  const m = useMessages();
  const locale = useFormattingLocale();
  const settings = useEnvironmentSettings(environmentId);
  const persist = usePersistEnvironmentProviderInstanceMutation(environmentId);
  const instance = settings.providerInstances[instanceId];
  const setting = instance && LIMIT_SETTING[instance.driver];
  if (!instance || !setting) return null;
  const { [setting]: saved, ...config } = (instance.config ?? {}) as Record<string, unknown>;
  const value = typeof saved === "string" && saved !== "" ? saved : DEFAULT;
  const limits = [
    ...new Set([
      ...LIMITS.filter((limit) => limit < maxTokens),
      ...(value === DEFAULT ? [] : [Number(value)]),
    ]),
  ].toSorted((left, right) => left - right);
  const labelOf = (option: string) =>
    option === DEFAULT ? m(AGENT_DEFAULT) : formatContextWindowTokens(Number(option), locale);
  const choose = async (option: string) => {
    const next = {
      ...instance,
      config: option === DEFAULT ? config : { ...config, [setting]: option },
    };
    const result = await persist(
      { operation: "upsert", instanceId, instance: next },
      buildProviderInstanceUpdatePatch({ settings, instanceId, instance: next }),
    );
    if (result._tag === "Failure") {
      toastManager.add({ type: "error", title: gt`Could not change when this account compacts` });
    }
  };
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span id="auto-compact-label">
          <T>Auto-compact at</T>
        </span>
        <Select
          value={value}
          disabled={disabled}
          onValueChange={(option) => {
            if (option !== null && option !== value) void choose(option);
          }}
        >
          <SelectTrigger size="xs" variant="ghost" aria-labelledby="auto-compact-label">
            <SelectValue>{labelOf(value)}</SelectValue>
          </SelectTrigger>
          <SelectPopup align="end">
            {[...limits.map(String), DEFAULT].map((option) => (
              <SelectItem key={option} value={option}>
                {labelOf(option)}
              </SelectItem>
            ))}
          </SelectPopup>
        </Select>
      </div>
      <p className="text-muted-foreground text-xs">
        <T>
          Lower uses less of your limit. Older messages are summarized sooner, for every chat on
          this account.
        </T>
      </p>
    </div>
  );
}
