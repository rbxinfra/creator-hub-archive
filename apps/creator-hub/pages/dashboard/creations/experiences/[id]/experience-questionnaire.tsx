import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { Translate } from '@rbx/intl';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import { PageLoading } from '@modules/miscellaneous/components';

/** Legacy `/experience-questionnaire` route: Content Rating lives at `/content-rating`. */
const ExperienceQuestionnaire: NextLayoutPage = () => {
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
      pathname: `/dashboard/creations/experiences/${id}/content-rating`,
      query,
    });
  }, [router]);

  return <PageLoading />;
};

ExperienceQuestionnaire.getPageLayout = (page) =>
  getCreationsPageLayout(page, {
    title: (
      <Translate
        namespace='CreatorDashboard.Navigation'
        translationKey='Heading.ExperienceQuestionnaire'
      />
    ),
  });
ExperienceQuestionnaire.loggerConfig = { rosId: RosTeams.ContentSuitability, priority: 'P0' };

export default ExperienceQuestionnaire;
