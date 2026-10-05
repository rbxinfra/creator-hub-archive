import { useEffect, type FC, type ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { useTranslation, withTranslation } from '@rbx/intl';
import { Typography } from '@rbx/ui';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import AudienceReach from '@modules/audience-reach/AudienceReach';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { useAnalyticsExperiencePermissions } from '@modules/experience-analytics-shared/hooks/useAnalyticsPermissions';
import { uninitializedUniverseId } from '@modules/miscellaneous/common';
import { PageLoading } from '@modules/miscellaneous/components';
import { PageNotFound } from '@modules/miscellaneous/error';
import AccessDeniedPage from '@modules/miscellaneous/error/components/AccessDeniedPage';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { useUniversePermissions } from '@modules/react-query/organizations';

const AudienceReachTitle: FC = withTranslation(() => {
  const { translate } = useTranslation();
  return <Typography variant='h1'>{translate('Heading.AudienceReach')}</Typography>;
}, [TranslationNamespace.AudienceReach]);

/**
 * Legacy `/audience-reach` route: when the updated publishing flow is on, Manage Audience
 * lives at `/manage-audience`.
 */
const AudienceReachPageRoute: NextLayoutPage = () => {
  const router = useRouter();
  const { ready, value: isUpdatedPublishingFlowEnabledValue } = useFlag(
    isUpdatedPublishingFlowEnabled,
  );
  const { isLoadingGame, isErrorLoadingGame, gameDetails } = useCurrentGame();

  const { userCanViewAnalyticsForUniverse, isPending: isPendingAnalyticsExperiencePermissions } =
    useAnalyticsExperiencePermissions(gameDetails?.id ?? uninitializedUniverseId);
  const { data: universePermissions, isPending: isPendingUniversePermissions } =
    useUniversePermissions(gameDetails?.id);

  useEffect(() => {
    if (!router.isReady || !ready || !isUpdatedPublishingFlowEnabledValue) {
      return;
    }

    const { id, ...query } = router.query;
    if (typeof id !== 'string') {
      return;
    }

    void router.replace({
      pathname: `/dashboard/creations/experiences/${id}/manage-audience`,
      query,
    });
  }, [router, ready, isUpdatedPublishingFlowEnabledValue]);

  if (!ready || isUpdatedPublishingFlowEnabledValue) {
    return <PageLoading />;
  }

  if (!isLoadingGame && (isErrorLoadingGame || gameDetails === null)) {
    // this must be checked first because the other querys will never resolve if gameDetails is null
    return <PageNotFound />;
  }

  if (isLoadingGame || isPendingAnalyticsExperiencePermissions || isPendingUniversePermissions) {
    return <PageLoading />;
  }

  const canView = userCanViewAnalyticsForUniverse || universePermissions?.publish === true;
  if (!canView) {
    return <AccessDeniedPage />;
  }

  return <AudienceReach />;
};

AudienceReachPageRoute.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, { title: <AudienceReachTitle /> });
AudienceReachPageRoute.loggerConfig = { rosId: RosTeams.GameOperations };

export default AudienceReachPageRoute;
