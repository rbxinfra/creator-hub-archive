import { useEffect, useLayoutEffect, useState } from 'react';
import { useOptionalUnifiedLoggerProvider } from '@rbx/unified-logger/react';
import { Visit } from './visit';
import type { CommittedSnapshot } from './visit';

export { Visit } from './visit';

export function useVisit(): Visit {
  const provider = useOptionalUnifiedLoggerProvider();

  // Construction is pure. Timing begins only with a committed reporter.
  const [visit] = useState(() => new Visit());
  const logger = provider?.unifiedLogger;
  const pageContext = provider?.pageContext;

  useLayoutEffect(() => {
    if (!logger || !pageContext) {
      visit.setLogger(undefined);
      return;
    }
    // Capture only committed attribution, never router URLs or private scope values.
    const attribution = {
      path: pageContext.path,
      tags: [...pageContext.tags],
      rosId: pageContext.rosId,
    };
    visit.setLogger({
      logWebVitalsEvent: (event) =>
        logger.logWebVitalsEvent({ ...event, pageContext: attribution }),
    });
  }, [visit, logger, pageContext]);

  useEffect(() => {
    visit.retain();
    return () => {
      visit.abandon();
    };
  }, [visit]);

  return visit;
}

/** Exactly one mounted boundary supplies the full committed scope/stage snapshot. */
export function ActiveReporter({
  visit,
  ...snapshot
}: CommittedSnapshot & { readonly visit: Visit }) {
  const [token] = useState(() => ({}));

  useLayoutEffect(() => {
    visit.activateReporter(token);
    return () => {
      visit.retireReporter(token);
    };
  }, [visit, token]);

  useEffect(() => {
    visit.commit(snapshot, token);
  });

  return null;
}
