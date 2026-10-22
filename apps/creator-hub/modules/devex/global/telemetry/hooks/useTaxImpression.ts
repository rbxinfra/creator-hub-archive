import { useEffect, useRef, type RefObject } from 'react';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';

// Pass a page-owned ref when the observed component can remount during a visit.
export function useTaxImpression(
  eventName: string,
  parameters: Record<string, string> | undefined,
  lastImpressionRef?: RefObject<string | undefined>,
) {
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const localImpressionRef = useRef<string | undefined>(undefined);
  const lastImpression = lastImpressionRef ?? localImpressionRef;

  useEffect(() => {
    if (parameters === undefined) {
      return;
    }
    if (process.env.buildTarget !== 'global') {
      return;
    }

    const key = JSON.stringify([
      eventName,
      Object.entries(parameters).sort(([left], [right]) => left.localeCompare(right)),
    ]);
    if (lastImpression.current === key) {
      return;
    }

    const observation = lastImpression.current === undefined ? 'initial' : 'state_change';
    lastImpression.current = key;
    unifiedLogger.logImpressionEvent({
      eventName,
      parameters: { ...parameters, observation },
      tags: ['tax-hub'],
    });
  }, [eventName, parameters, unifiedLogger, lastImpression]);
}
