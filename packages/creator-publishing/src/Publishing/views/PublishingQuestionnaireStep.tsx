import React, { type FunctionComponent } from 'react';
import { PublishingPlatform } from '../../telemetry/publishingEvents';
import { usePublishing } from '../contexts/PublishingContext';
import { usePublishingData } from '../contexts/PublishingDataContext';

const PublishingQuestionnaireStep: FunctionComponent = () => {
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
      })}
    </>
  );
};

export default PublishingQuestionnaireStep;
