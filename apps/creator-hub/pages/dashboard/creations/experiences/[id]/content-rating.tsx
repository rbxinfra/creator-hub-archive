import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
import { Translate } from '@rbx/intl';
import { isUpdatedPublishingFlowEnabled } from '@generated/flags/creatorPlatform';
import Authenticated from '@modules/authentication/Authenticated';
import getCreationsPageLayout from '@modules/creations/common/implementations/getCreationsPageLayout';
import ExperienceQuestionnaireContainer from '@modules/experience-questionnaire/containers/ExperienceQuestionnaireContainer';

const ContentRating: NextLayoutPage = () => {
  return (
    <Authenticated>
      <ExperienceQuestionnaireContainer />
    </Authenticated>
  );
};

ContentRating.getPageLayout = (page: ReactNode) =>
  getCreationsPageLayout(page, {
    flag: isUpdatedPublishingFlowEnabled,
    title: (
      <Translate namespace='CreatorDashboard.Navigation' translationKey='Heading.ContentRating' />
    ),
  });
ContentRating.loggerConfig = { rosId: RosTeams.ContentSuitability };

export default ContentRating;
