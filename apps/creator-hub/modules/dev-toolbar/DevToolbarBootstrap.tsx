import { lazy, Suspense, useEffect, useState, type FC } from 'react';
import { ErrorBoundary } from '@sentry/nextjs';
import initializeFeatureFlags from '@modules/feature-flags/initializeFeatureFlags';
import type { DevToolbarPageConfig } from './types';

const CreatorHubDevToolbar = lazy(() => import('./CreatorHubDevToolbar'));

const DevToolbarBootstrap: FC<DevToolbarPageConfig> = (pageConfig) => {
  const [eligible, setEligible] = useState(false);

  // Enables local flag overrides; the result says whether the user may use developer tooling.
  useEffect(() => {
    void initializeFeatureFlags()
      .enableOverrides(
        process.env.NODE_ENV === 'development'
          ? { mode: 'development' }
          : { mode: 'authorized-only', useDefault: true },
      )
      .then(setEligible, () => setEligible(false));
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
