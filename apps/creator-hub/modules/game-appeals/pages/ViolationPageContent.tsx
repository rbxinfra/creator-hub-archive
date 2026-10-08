import { useRouter } from 'next/router';
import { IXPLayers } from '@modules/clients/ixpExperiments';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import useIXPParameters from '@modules/miscellaneous/hooks/useIXPParameters';
import ViolationDetails from '../components/ViolationDetails';

const ViolationPageContent = () => {
  const { isReady, query } = useRouter();
  const { isFetched, params } = useIXPParameters(IXPLayers.CreatorHubGameAppeals);

  if (!isReady || !isFetched) {
    return <PageLoading />;
  }
  const universeId = Number(query.universeId);
  if (
    !params.gameAppealsEnabled ||
    !Number.isSafeInteger(universeId) ||
    typeof query.violationId !== 'string'
  ) {
    return <PageNotFound />;
  }
  return <ViolationDetails universeId={universeId} violationId={query.violationId} />;
};

export default ViolationPageContent;
