import type { NextLayoutPage } from 'next';
import { useFlag } from '@rbx/flags';
import { isClientSessionsEnabled as isClientSessionsEnabledFlag } from '@generated/flags/creatorAnalytics';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import ServerSessionDetailsPageContent from '@modules/universe-observability/components/ServerSessionDetailsPageContent';
import ServerSessionPageTitle from '@modules/universe-observability/components/ServerSessionPageTitle';
import useUniverseRelatedServerJob from '@modules/universe-observability/hooks/useUniverseRelatedServerJob';

const ServerSession: NextLayoutPage = () => {
  const { isErrorLoadingUniverse, isLoadingUniverse, universeId } = useUniverseRelatedServerJob();
  const { ready, value: isClientSessionsEnabled } = useFlag(isClientSessionsEnabledFlag, {
    universeId,
  });

  if (isLoadingUniverse || !ready) {
    return <PageLoading />;
  }

  if (isErrorLoadingUniverse || !isClientSessionsEnabled) {
    return <PageNotFound />;
  }

  return <ServerSessionDetailsPageContent />;
};

ServerSession.getPageLayout = (page) =>
  getCreationsPageLayout(page, { title: <ServerSessionPageTitle /> });
ServerSession.loggerConfig = { rosId: RosTeams.Analytics };

export default ServerSession;
