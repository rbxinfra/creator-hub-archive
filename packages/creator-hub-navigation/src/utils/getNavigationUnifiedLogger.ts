import { UnifiedLogger } from '@rbx/unified-logger';
import type { TBuildTarget, TTargetEnvironment } from '../types';
import { getEventBasePath } from './getBasePaths';

const loggersByEventBaseUrl = new Map<string, UnifiedLogger>();

/**
 * One shell logger per event endpoint for the whole session. A layout that narrows the navigation
 * configs for its route tree logs through the shell's instance instead of standing up a second
 * logger and session service.
 */
export default function getNavigationUnifiedLogger(
  target: TBuildTarget,
  environment: TTargetEnvironment,
): UnifiedLogger {
  const eventBaseUrl = getEventBasePath(target, environment);
  const existingLogger = loggersByEventBaseUrl.get(eventBaseUrl);
  if (existingLogger) {
    return existingLogger;
  }

  const logger = new UnifiedLogger({
    eventBaseUrl,
    product: 'CreatorHubShell',
    sessionProductGroup: 'CreatorHub',
  });
  loggersByEventBaseUrl.set(eventBaseUrl, logger);
  return logger;
}
