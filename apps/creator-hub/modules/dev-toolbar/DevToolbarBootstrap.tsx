import { lazy, Suspense, useEffect, useState, type FC } from 'react';
import { ErrorBoundary } from '@sentry/nextjs';
import type { PagePriority } from '@rbx/unified-logger/react';
import { initFlagOverrides } from '@modules/feature-flag-local-overrides/initFlagOverrides';

const CreatorHubDevToolbar = lazy(() => import('./CreatorHubDevToolbar'));

const DevToolbarBootstrap: FC<{ priority?: PagePriority }> = ({ priority }) => {
  const [eligible, setEligible] = useState(false);

  useEffect(() => {
    void initFlagOverrides().then(setEligible, () => setEligible(false));
  }, []);

  return eligible ? (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <CreatorHubDevToolbar priority={priority} />
      </Suspense>
    </ErrorBoundary>
  ) : null;
};

export default DevToolbarBootstrap;
