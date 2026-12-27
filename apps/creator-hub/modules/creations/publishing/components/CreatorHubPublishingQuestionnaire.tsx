import type { FunctionComponent } from 'react';
import {
  PublishingQuestionnaire,
  PublishingQuestionnaireV2,
  QuestionnaireHostProvider,
  useUniverseQuestionnaireV2Gate,
  type QuestionnaireHostContextValue,
  type TPublishingQuestionnaireProps,
} from '@rbx/creator-publishing/Questionnaire';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { TPublishingQuestionnaireVersion } from '../hooks/usePublishingQuestionnaireV2Gate';
import showPublishingNotification from '../utils/showPublishingNotification';

const questionnaireStepper: QuestionnaireHostContextValue['questionnaireStepper'] = {
  size: 'Medium',
};
const questionnaireTypography: QuestionnaireHostContextValue['questionnaireTypography'] = {
  questionPrompt: 'BodyMedium',
};
// V2 uses the Studio dialog's sizes, which fit the same width.
const questionnaireStepperV2: QuestionnaireHostContextValue['questionnaireStepper'] = {
  size: 'XSmall',
};
const questionnaireTypographyV2: QuestionnaireHostContextValue['questionnaireTypography'] = {
  questionPrompt: 'BodySmall',
};

const QuestionnaireLoading: FunctionComponent = () => {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.Creations);
  return (
    <div className='flex height-full items-center justify-center'>
      <ProgressCircle ariaLabel={translate('Label.Loading')} size='Large' variant='Indeterminate' />
    </div>
  );
};
const TranslatedQuestionnaireLoading = withTranslation(QuestionnaireLoading, [
  TranslationNamespace.Creations,
]);

export type TCreatorHubPublishingQuestionnaireProps = TPublishingQuestionnaireProps & {
  questionnaireVersion: TPublishingQuestionnaireVersion;
};

const CreatorHubPublishingQuestionnaire: FunctionComponent<
  TCreatorHubPublishingQuestionnaireProps
> = ({ questionnaireVersion, ...props }) => {
  const { isFetched, shouldUseV2 } = useUniverseQuestionnaireV2Gate(
    props.universeId,
    questionnaireVersion,
  );

  let questionnaire = (
    <QuestionnaireHostProvider
      scrollContainerId={SCROLL_CONTAINER_ID}
      onNotify={showPublishingNotification}
      questionnaireStepper={questionnaireStepper}
      questionnaireTypography={questionnaireTypography}>
      <PublishingQuestionnaire {...props} />
    </QuestionnaireHostProvider>
  );
  if (!isFetched) {
    questionnaire = <TranslatedQuestionnaireLoading />;
  } else if (shouldUseV2) {
    questionnaire = (
      <QuestionnaireHostProvider
        scrollContainerId={SCROLL_CONTAINER_ID}
        onNotify={showPublishingNotification}
        surface='creatorHub'
        onGuidancePanelOpenChange={props.onGuidancePanelOpenChange}
        questionnaireStepper={questionnaireStepperV2}
        questionnaireTypography={questionnaireTypographyV2}>
        <PublishingQuestionnaireV2
          {...props}
          enableProposedIarcQuestionnaire={questionnaireVersion.enableProposedIarcQuestionnaire}
        />
      </QuestionnaireHostProvider>
    );
  }

  return <div className='width-full [flex-grow:1] [min-height:0]'>{questionnaire}</div>;
};

export default CreatorHubPublishingQuestionnaire;
