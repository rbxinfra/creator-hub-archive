import { useRouter } from 'next/router';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { useCurrentGame } from '@modules/providers/game/GameProvider';

const SERVER_JOB_DETAILS_ROUTE = '/observability/server-jobs/[jobId]';

const useUniverseRelatedServerJob = () => {
  const { pathname, query } = useRouter();
  const { gameDetails, isErrorLoadingGame, isLoadingGame } = useCurrentGame();
  const loadedUniverseId = gameDetails?.id;
  const hasUniverseId = loadedUniverseId != null;
  const routeJobId = typeof query.jobId === 'string' ? query.jobId : undefined;
  const jobId = pathname.endsWith(SERVER_JOB_DETAILS_ROUTE) ? routeJobId : undefined;
  const routeUniverseId = typeof query.id === 'string' ? Number(query.id) : undefined;
  const isLoadedUniverseForRoute = loadedUniverseId != null && loadedUniverseId === routeUniverseId;

  return {
    universeId: isLoadedUniverseForRoute ? loadedUniverseId : uninitializedUniverseId,
    jobId,
    isErrorLoadingUniverse: isErrorLoadingGame ? true : !hasUniverseId,
    isLoadingUniverse: isLoadingGame || (hasUniverseId && !isLoadedUniverseForRoute),
  };
};

export default useUniverseRelatedServerJob;
