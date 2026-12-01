import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { Translate } from '@rbx/intl';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';

/**
 * Legacy experience-level `/configure` route: Game Details lives at `/game-details`.
 * Nested configure routes are unchanged.
 */
const Configure: NextLayoutPage = () => {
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
      pathname: `/dashboard/creations/experiences/${id}/game-details`,
      query,
    });
  }, [router]);

  return <PageLoading />;
};

Configure.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.ContentSettings' />
    ),
  });
Configure.loggerConfig = { rosId: RosTeams.CollaborativeTools, priority: 'P0' };

export default Configure;
