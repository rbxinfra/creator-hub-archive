import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { SnackbarProvider } from '@rbx/ui';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
import ConfigureContainer from '@modules/creations/basicSettings/components/ConfigureExperienceContainer/ConfigureExperienceContainer';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';

/**
 * Legacy experience-level `/configure` route: when the updated publishing flow is on,
 * Game Details lives at `/game-details`. Nested configure routes are unchanged.
 */
const Configure: NextLayoutPage = () => {
  const router = useRouter();
  const { ready, value: isUpdatedPublishingFlowEnabledValue } = useFlag(
    isUpdatedPublishingFlowEnabled,
  );

  useEffect(() => {
    if (!router.isReady || !ready || !isUpdatedPublishingFlowEnabledValue) {
      return;
    }

    const { id, ...query } = router.query;
    if (typeof id !== 'string') {
      return;
    }

    void router.replace({
      pathname: `/dashboard/creations/experiences/${id}/game-details`,
      query,
    });
  }, [router, ready, isUpdatedPublishingFlowEnabledValue]);

  if (!ready || isUpdatedPublishingFlowEnabledValue) {
    return <PageLoading />;
  }

  return (
    <Authenticated>
      <SnackbarProvider>
        <ConfigureContainer />
      </SnackbarProvider>
    </Authenticated>
  );
};

Configure.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.ContentSettings' />
    ),
  });
Configure.loggerConfig = { rosId: RosTeams.CollaborativeTools };

export default Configure;
