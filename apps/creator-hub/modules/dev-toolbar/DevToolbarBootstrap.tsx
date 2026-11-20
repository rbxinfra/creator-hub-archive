import { lazy, Suspense, useEffect, useState, type FC } from 'react';
import { ErrorBoundary } from '@sentry/nextjs';
import { initFlagOverrides } from '@modules/feature-flag-local-overrides/initFlagOverrides';

const CreatorHubDevToolbar = lazy(() => import('./CreatorHubDevToolbar'));

const DevToolbarBootstrap: FC = () => {
  const [eligible, setEligible] = useState(false);

  useEffect(() => {
    void initFlagOverrides().then(setEligible, () => setEligible(false));
  }, []);

  return eligible ? (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <CreatorHubDevToolbar />
      </Suspense>
    </ErrorBoundary>
  ) : null;
};

export default DevToolbarBootstrap;
