import { lazy, Suspense, useEffect, useState, type FC } from 'react';
import { ErrorBoundary } from '@sentry/nextjs';
import { initFlagOverrides } from '@modules/feature-flag-local-overrides/initFlagOverrides';
import type { DevToolbarPageConfig } from './types';

const CreatorHubDevToolbar = lazy(() => import('./CreatorHubDevToolbar'));

const DevToolbarBootstrap: FC<DevToolbarPageConfig> = (pageConfig) => {
  const [eligible, setEligible] = useState(false);

  useEffect(() => {
    void initFlagOverrides().then(setEligible, () => setEligible(false));
  }, []);

  return eligible ? (
    <ErrorBoundary>
      <Suspense fallback={null}>
        <CreatorHubDevToolbar {...pageConfig} />
      </Suspense>
    </ErrorBoundary>
  ) : null;
};

export default DevToolbarBootstrap;
