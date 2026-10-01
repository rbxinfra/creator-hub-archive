import type { FunctionComponent } from 'react';
import {
  PublishingQuestionnaire,
  QuestionnaireHostProvider,
  type QuestionnaireHostContextValue,
  type QuestionnaireNotification,
  type TPublishingQuestionnaireProps,
} from '@rbx/creator-publishing/Questionnaire';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { toast } from '@modules/monetization-shared/snackbar/actions';

const showQuestionnaireNotification = ({ title, message, severity }: QuestionnaireNotification) => {
  toast({
    title: message || title,
    icon: severity === 'error' ? 'icon-regular-circle-x' : 'icon-regular-circle-check',
  });
};

const questionnaireStepper: QuestionnaireHostContextValue['questionnaireStepper'] = {
  size: 'Medium',
};
const questionnaireTypography: QuestionnaireHostContextValue['questionnaireTypography'] = {
  questionPrompt: 'BodyMedium',
};

const CreatorHubPublishingQuestionnaire: FunctionComponent<TPublishingQuestionnaireProps> = (
  props,
) => (
  <div className='height-[560px] width-full max-width-[800px]'>
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      onNotify={showQuestionnaireNotification}
      questionnaireStepper={questionnaireStepper}
      questionnaireTypography={questionnaireTypography}>
      <PublishingQuestionnaire {...props} />
    </QuestionnaireHostProvider>
  </div>
);

export default CreatorHubPublishingQuestionnaire;
