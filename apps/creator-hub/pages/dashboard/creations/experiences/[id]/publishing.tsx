import { useEffect } from 'react';
import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';

/**
 * Legacy `/publishing` route: when the updated publishing flow is on, Manage Audience
 * lives at `/manage-audience`. When the flag is off, the layout shows PageNotFound
 * (same as manage-audience) because the old publishing page was fully replaced.
 */
const Publishing: NextLayoutPage = () => {
  const router = useRouter();

  useEffect(() => {
    if (!router.isReady) {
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
  }, [router]);

  return <PageLoading />;
};

Publishing.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate
        translationKey='Heading.ManageAudience'
        namespace='CreatorDashboard.AudienceReach'
      />
    ),
  });
Publishing.loggerConfig = { rosId: RosTeams.Publishing };

export default Publishing;
