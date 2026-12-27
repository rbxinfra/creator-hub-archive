import type { PageFallbacks } from '../types/page';
import type { Readiness } from './readiness';

export function Fallback({
  fallback,
  pageId,
  readiness,
  stage,
}: {
  readonly fallback: PageFallbacks;
  readonly pageId: string;
  readonly readiness: Readiness;
  readonly stage: 'access' | 'content';
}) {
  switch (readiness.kind) {
    case 'ready':
      return null;
    case 'waiting': {
      if (readiness.reason === 'offline' || readiness.reason === 'paused') {
        const Surface = fallback.paused;
        return (
          <Surface
            pageId={pageId}
            stage={stage}
            pendingIds={readiness.pendingIds}
            reason={readiness.reason}
          />
        );
      }

      const Surface = fallback.loading;
      return <Surface pageId={pageId} stage={stage} pendingIds={readiness.pendingIds} />;
    }
    case 'error': {
      const Surface = stage === 'access' ? fallback.accessError : fallback.requiredError;
      const primaryFailure = readiness.failures[0];
      if (!primaryFailure) {
        throw new Error('An error requires a failing root');
      }

      return (
        <Surface
          pageId={pageId}
          primaryFailure={primaryFailure}
          failures={readiness.failures}
          recovery={readiness.recovery}
        />
      );
    }
    case 'unavailable': {
      const Surface =
        readiness.presentation === 'forbidden' ? fallback.forbidden : fallback.notFound;
      return <Surface pageId={pageId} requestId={readiness.requestId} />;
    }
    default:
      return readiness satisfies never;
  }
}
