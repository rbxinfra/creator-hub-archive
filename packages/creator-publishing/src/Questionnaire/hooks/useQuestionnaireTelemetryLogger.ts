import { useMemo } from 'react';
import { useOptionalUnifiedLoggerProvider } from '@rbx/unified-logger/react';
import { getCreatorPublishingClientLogger } from '../../clients/creatorPublishingClientLogging';
import type { QuestionnaireTelemetryLogger } from '../utils/questionnaireEvents';

// Emits nothing. Used only when neither a `UnifiedLoggerProvider` nor a host-configured client
// logger is available, so a host that wires up neither (e.g. a minimal Studio embed) does not crash
// on `useUnifiedLoggerProvider`'s throw.
const NOOP_LOGGER: QuestionnaireTelemetryLogger = {
  logImpressionEvent: () => {},
};

/**
 * Resolves the logger used for questionnaire product events, tolerating a missing provider:
 *   1. the host's `UnifiedLoggerProvider` (full page-tagged telemetry, when mounted), else
 *   2. the logger passed to `configureCreatorPublishingClients` at host startup, else
 *   3. a no-op.
 *
 * Hosts should still render `UnifiedLoggerProvider` from `@rbx/unified-logger/react` for complete
 * telemetry; this only guarantees the containers do not throw when it is absent.
 */
const useQuestionnaireTelemetryLogger = (): QuestionnaireTelemetryLogger => {
  const provider = useOptionalUnifiedLoggerProvider();

  return useMemo(
    () => provider?.unifiedLogger ?? getCreatorPublishingClientLogger() ?? NOOP_LOGGER,
    [provider],
  );
};

export default useQuestionnaireTelemetryLogger;
