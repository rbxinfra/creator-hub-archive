import type { FC } from 'react';
import { useCallback } from 'react';
import { useRouter } from 'next/router';
import { StatusCodes } from '@rbx/core';
import Authenticated from '@modules/authentication/Authenticated';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { PageLoading } from '@modules/miscellaneous/components';
import { ErrorPage } from '@modules/miscellaneous/error';
import LoadError from '@modules/miscellaneous/error/LoadError';
import { AntiCheatImpactProvider } from '../impact/AntiCheatImpactProvider';
import AntiCheatV1View from './AntiCheatV1View';

type AntiCheatV1PageProps = {
  universeId: number;
};

/** V1 only shows analytics, so it requires permission to view the experience's analytics. */
const AntiCheatV1Page: FC<AntiCheatV1PageProps> = ({ universeId }) => {
  const router = useRouter();
  const permissions = useAnalyticsExperiencePermissions(universeId);

  // The permissions hook doesn't expose a refetch, so retrying reloads the page.
  const handleReload = useCallback(() => {
    router.reload();
  }, [router]);

  if (permissions.isPending) {
    return <PageLoading />;
  }

  if (permissions.isError) {
    return <LoadError onReload={handleReload} />;
  }

  if (!permissions.userCanViewAnalyticsForUniverse) {
    return <ErrorPage errorCode={StatusCodes.FORBIDDEN} />;
  }

  return (
    <Authenticated>
      <AntiCheatImpactProvider>
        <AntiCheatV1View universeId={universeId} />
      </AntiCheatImpactProvider>
    </Authenticated>
  );
};

export default AntiCheatV1Page;
