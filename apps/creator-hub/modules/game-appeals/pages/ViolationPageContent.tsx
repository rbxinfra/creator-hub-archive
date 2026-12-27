import { useRouter } from 'next/router';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import { useUniverseId } from '@modules/monetization-shared/route/useUniverseId';
import ViolationDetails from '../components/ViolationDetails';

const ViolationPageContent = () => {
  const { query } = useRouter();
  const { isFetched, params } = useIXPParameters(IXPLayers.CreatorHubGameAppeals);
  // games-api gives restricted games an ID of 0, so the ID comes from the route.
  const { universeId, isLoading: isLoadingUniverseId } = useUniverseId();

  if (!isFetched || isLoadingUniverseId) {
    return <PageLoading />;
  }
  if (
    !params.gameAppealsEnabled ||
    universeId === undefined ||
    typeof query.violationId !== 'string'
  ) {
    return <PageNotFound />;
  }
  return <ViolationDetails universeId={universeId} violationId={query.violationId} />;
};

export default ViolationPageContent;
