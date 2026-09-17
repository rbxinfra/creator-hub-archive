import { UnifiedLogger } from '@rbx/unified-logger';
import type { PublishingTelemetryLogger } from './publishingEvents';

const noop = () => {};
const noopPublishingLogger: PublishingTelemetryLogger = {
  logClickEvent: noop,
  logImpressionEvent: noop,
};

export const createPublishingLogger = (robloxSiteDomain: string): UnifiedLogger =>
  new UnifiedLogger({
    eventBaseUrl: `https://ecsv2.${robloxSiteDomain}`,
    product: 'CreatorDashboard',
    sessionProductGroup: 'CreatorHub',
  });

export const resolvePublishingLogger = (
  logger: PublishingTelemetryLogger | undefined,
  robloxSiteDomain: string | undefined,
): PublishingTelemetryLogger => {
  if (logger) {
    return logger;
  }
  return robloxSiteDomain ? createPublishingLogger(robloxSiteDomain) : noopPublishingLogger;
};
