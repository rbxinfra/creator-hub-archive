import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import {
  isClientSessionDetailsV2Enabled as isClientSessionDetailsV2EnabledFlag,
  isClientSessionsEnabled as isClientSessionsEnabledFlag,
} from '@generated/flags/creatorAnalytics';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import ClientSessionDetailsPageContent from '@modules/universe-observability/components/ClientSessionDetailsPageContent';
import ClientSessionDetailsPageContentV2 from '@modules/universe-observability/components/ClientSessionDetailsPageContentV2';
import ClientSessionsPageTitle from '@modules/universe-observability/components/ClientSessionsPageTitle';
import useUniverseRelatedSession from '@modules/universe-observability/hooks/useUniverseRelatedSession';

const ClientSession: NextLayoutPage = () => {
  const { isErrorLoadingUniverse, isLoadingUniverse, universeId } = useUniverseRelatedSession();
  const { ready, value: isClientSessionsEnabled } = useFlag(isClientSessionsEnabledFlag, {
    universeId,
  });
  const { ready: isDetailsV2Ready, value: isClientSessionDetailsV2Enabled } = useFlag(
    isClientSessionDetailsV2EnabledFlag,
    { universeId },
  );

  if (isLoadingUniverse || !ready || !isDetailsV2Ready) {
    return <PageLoading />;
  }

  if (isErrorLoadingUniverse || !isClientSessionsEnabled) {
    return <PageNotFound />;
  }

  return isClientSessionDetailsV2Enabled ? (
    <ClientSessionDetailsPageContentV2 />
  ) : (
    <ClientSessionDetailsPageContent />
  );
};

ClientSession.getPageLayout = (page) =>
  getCreationsPageLayout(page, { title: <ClientSessionsPageTitle /> });
ClientSession.loggerConfig = { rosId: RosTeams.Analytics };

export default ClientSession;
