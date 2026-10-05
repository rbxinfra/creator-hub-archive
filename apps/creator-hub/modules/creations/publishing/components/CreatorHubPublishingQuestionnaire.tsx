import type { FunctionComponent } from 'react';
import {
  PublishingQuestionnaire,
  QuestionnaireHostProvider,
  type QuestionnaireHostContextValue,
  type TPublishingQuestionnaireProps,
} from '@rbx/creator-publishing/Questionnaire';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import showPublishingNotification from '../utils/showPublishingNotification';

const questionnaireStepper: QuestionnaireHostContextValue['questionnaireStepper'] = {
  size: 'Medium',
};
const questionnaireTypography: QuestionnaireHostContextValue['questionnaireTypography'] = {
  questionPrompt: 'BodyMedium',
};

const CreatorHubPublishingQuestionnaire: FunctionComponent<TPublishingQuestionnaireProps> = (
  props,
) => (
  <div className='width-full [flex-grow:1] [min-height:0]'>
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      onNotify={showPublishingNotification}
      questionnaireStepper={questionnaireStepper}
      questionnaireTypography={questionnaireTypography}>
      <PublishingQuestionnaire {...props} />
    </QuestionnaireHostProvider>
  </div>
);

export default CreatorHubPublishingQuestionnaire;
