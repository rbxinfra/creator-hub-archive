import { useEffect } from 'react';
import type { NextLayoutPage } from 'next';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ExperienceQuestionnaireContainer from '@modules/experience-questionnaire/containers/ExperienceQuestionnaireContainer';
import { PageLoading } from '@modules/miscellaneous/components';

/**
 * Legacy `/experience-questionnaire` route: when the updated publishing flow is on,
 * Content Rating lives at `/content-rating`.
 */
const ExperienceQuestionnaire: NextLayoutPage = () => {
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
      pathname: `/dashboard/creations/experiences/${id}/content-rating`,
      query,
    });
  }, [router, ready, isUpdatedPublishingFlowEnabledValue]);

  if (!ready || isUpdatedPublishingFlowEnabledValue) {
    return <PageLoading />;
  }

  return (
    <Authenticated>
      <ExperienceQuestionnaireContainer />
    </Authenticated>
  );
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
ExperienceQuestionnaire.loggerConfig = { rosId: RosTeams.ContentSuitability };

export default ExperienceQuestionnaire;
