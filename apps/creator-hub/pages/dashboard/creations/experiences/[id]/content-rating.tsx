import type { ReactNode } from 'react';
import type { NextLayoutPage } from 'next';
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

ContentRating.getPageLayout = (page: ReactNode) => getCreationsPageLayout(page);
ContentRating.loggerConfig = { rosId: RosTeams.ContentSuitability, priority: 'P0' };

export default ContentRating;
