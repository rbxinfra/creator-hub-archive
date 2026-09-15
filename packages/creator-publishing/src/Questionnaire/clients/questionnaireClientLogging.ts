import type { UnifiedLogger } from '@rbx/unified-logger';

// Host-injected logging contract for the questionnaire's `@rbx/clients-core` clients. The clients
// are module-level singletons, so a render-time React context cannot supply their logger — the host
// must configure it once at startup (before the clients are first used) via
// `configureQuestionnaireClients`. Passing the logger installs `@rbx/clients-core`'s instrumentation
// middleware, restoring per-request `apivitals` telemetry (latency / status / URL / schema path).
//
// This mirrors the imperative `configure()` idiom in `packages/cueing/core/configure.ts`, and keeps
// the package free of any host-specific import (e.g. creator-hub's `@modules/eventStream`): the host
// hands in its own `@rbx/unified-logger` instance.

export type QuestionnaireClientLoggingConfig = {
  unifiedLogger: UnifiedLogger;
};

let unifiedLogger: UnifiedLogger | undefined;

/** Host startup hook: injects the Unified Logger used for questionnaire client request telemetry. */
export const configureQuestionnaireClients = (config: QuestionnaireClientLoggingConfig): void => {
  unifiedLogger = config.unifiedLogger;
};

/** Non-throwing accessor read when a client configuration is built. Undefined if unconfigured. */
export const getQuestionnaireClientLogger = (): UnifiedLogger | undefined => unifiedLogger;

/** Test helper: clears the configured logger between test cases. */
export const resetQuestionnaireClients = (): void => {
  unifiedLogger = undefined;
};
