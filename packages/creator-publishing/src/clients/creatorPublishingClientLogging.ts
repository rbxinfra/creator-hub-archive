import type { UnifiedLogger } from '@rbx/unified-logger';

export type CreatorPublishingClientLoggingConfig = {
  unifiedLogger: UnifiedLogger;
};

let unifiedLogger: UnifiedLogger | undefined;

/** Injects the Unified Logger used for Creator Publishing client request telemetry. */
export const configureCreatorPublishingClients = (
  config: CreatorPublishingClientLoggingConfig,
): void => {
  unifiedLogger = config.unifiedLogger;
};

/** Non-throwing accessor read when a client is built. Undefined if unconfigured. */
export const getCreatorPublishingClientLogger = (): UnifiedLogger | undefined => unifiedLogger;

/** Test helper: clears the configured logger between test cases. */
export const resetCreatorPublishingClients = (): void => {
  unifiedLogger = undefined;
};
