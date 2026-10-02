import React, { type FunctionComponent } from 'react';
import type { TPublishingQuestionnaireProps } from '../../Questionnaire/containers/PublishingQuestionnaire';
import { PublishingPlatform } from '../../telemetry/publishingEvents';
import { usePublishing } from '../contexts/PublishingContext';
import { usePublishingData } from '../contexts/PublishingDataContext';

type TPublishingQuestionnaireStepProps = Pick<
  TPublishingQuestionnaireProps,
  'variant' | 'onBusyChange'
>;

const PublishingQuestionnaireStep: FunctionComponent<TPublishingQuestionnaireStepProps> = ({
  variant,
  onBusyChange,
}) => {
  const { universeId } = usePublishingData();
  const { actions, configuration, host, platform } = usePublishing();
  return (
    <>
      {host.renderQuestionnaire?.({
        universeId,
        canSkipAgeVerification: configuration.isAgeVerified,
        entryPoint:
          platform === PublishingPlatform.Studio ? 'studioPublishing' : 'creatorHubPublishing',
        onBack: actions.backFromQuestionnaire,
        onCancel: actions.cancelQuestionnaire,
        onSubmitted: actions.questionnaireSubmitted,
        submitAction: configuration.questionnairePurpose === 'rating' ? 'Submit' : 'Publish',
        variant,
        onBusyChange,
      })}
    </>
  );
};

export default PublishingQuestionnaireStep;
