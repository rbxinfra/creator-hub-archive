import type { FunctionComponent, PropsWithChildren } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { isClientSessionsEnabled as isClientSessionsEnabledFlag } from '@generated/flags/creatorAnalytics';
import UrlRedirectProvider from '@modules/experience-analytics-shared/context/UrlRedirectProvider';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import PageNotFound from '@modules/miscellaneous/error/components/PageNotFound';
import { isObservabilityServerManagementPath } from '../utils/serverManagementRoutes';

const UniverseRouteGate: FunctionComponent<PropsWithChildren<{ universeId: number }>> = ({
  universeId,
  children,
}) => {
  const { pathname } = useRouter();
  const { ready, value: isObservabilityRouteEnabled } = useFlag(isClientSessionsEnabledFlag, {
    universeId,
  });

  if (!ready) {
    return <PageLoading />;
  }

  if (isObservabilityServerManagementPath(pathname) === isObservabilityRouteEnabled) {
    return <>{children}</>;
  }

  return isObservabilityRouteEnabled ? <UrlRedirectProvider /> : <PageNotFound />;
};

/**
 * Serves server management under `/observability/server-management` when isClientSessionsEnabled
 * is on for the universe (legacy `/server-management` routes redirect there), and from the legacy
 * routes otherwise.
 */
const ServerManagementRouteGate: FunctionComponent<PropsWithChildren> = ({ children }) => {
  const { isReady, query } = useRouter();
  const universeId = Number(query.id);

  if (!isReady) {
    return <PageLoading />;
  }

  if (!Number.isInteger(universeId) || universeId <= 0) {
    return <PageNotFound />;
  }

  // useFlag keeps the previous universe's value while re-evaluating, so remount per universe.
  return (
    <UniverseRouteGate key={universeId} universeId={universeId}>
      {children}
    </UniverseRouteGate>
  );
};

export default ServerManagementRouteGate;
