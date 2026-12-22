import {
  OrchestrationV2GetContextBreakdownError,
  type OrchestrationV2GetContextBreakdownInput,
  type OrchestrationV2GetContextBreakdownResult,
} from "@t3tools/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import * as ProviderSessionManager from "./ProviderSessionManager.ts";
import * as ThreadManagement from "./ThreadManagementService.ts";

/** Asks a thread's running agent what fills its context window. It never starts an agent. */
export class ContextBreakdownQuery extends Context.Service<
  ContextBreakdownQuery,
  {
    readonly getContextBreakdown: (
      input: OrchestrationV2GetContextBreakdownInput,
    ) => Effect.Effect<
      OrchestrationV2GetContextBreakdownResult,
      OrchestrationV2GetContextBreakdownError
    >;
  }
>()("t3/orchestration-v2/ContextBreakdownQuery") {}

const NOT_REPORTED: OrchestrationV2GetContextBreakdownResult = { breakdown: null };

const make = Effect.gen(function* () {
  const threads = yield* ThreadManagement.ThreadManagementService;
  const sessions = yield* ProviderSessionManager.ProviderSessionManagerV2;

  const getContextBreakdown = Effect.fn("ContextBreakdownQuery.getContextBreakdown")(
    function* (input: OrchestrationV2GetContextBreakdownInput) {
      const { thread, providerThreads } = yield* threads.getThreadRecords(input.threadId, [
        "providerThreads",
      ]);
      const providerThread = providerThreads.find(
        (candidate) => candidate.id === thread.activeProviderThreadId,
      );
      if (!providerThread?.providerSessionId) return NOT_REPORTED;
      const session = Option.getOrUndefined(yield* sessions.get(providerThread.providerSessionId));
      if (session?.contextBreakdown === undefined) return NOT_REPORTED;
      return {
        breakdown: yield* session
          .contextBreakdown(providerThread)
          .pipe(
            Effect.catchTags({ ProviderAdapterSessionStoppedError: () => Effect.succeed(null) }),
          ),
      };
    },
    (effect, input) =>
      effect.pipe(
        Effect.mapError(
          (cause) =>
            new OrchestrationV2GetContextBreakdownError({ threadId: input.threadId, cause }),
        ),
      ),
  );

  return ContextBreakdownQuery.of({ getContextBreakdown });
});

export const layer = Layer.effect(ContextBreakdownQuery, make);
