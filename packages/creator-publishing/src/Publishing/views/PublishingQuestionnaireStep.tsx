import React, { type FunctionComponent, useMemo } from 'react';
import type {
  TPublishingQuestionnaireGameDetails,
  TPublishingQuestionnaireProps,
} from '../../Questionnaire/containers/PublishingQuestionnaire';
import { PublishingPlatform } from '../../telemetry/publishingEvents';
import { usePublishing } from '../contexts/PublishingContext';
import { usePublishingData } from '../contexts/PublishingDataContext';

type TPublishingQuestionnaireStepProps = Pick<
  TPublishingQuestionnaireProps,
  'variant' | 'onBusyChange' | 'onHeadingChange' | 'onGuidancePanelOpenChange'
>;

const PublishingQuestionnaireStep: FunctionComponent<TPublishingQuestionnaireStepProps> = ({
  variant,
  onBusyChange,
  onHeadingChange,
  onGuidancePanelOpenChange,
}) => {
  const { universeId, experience } = usePublishingData();
  const { actions, configuration, host, platform } = usePublishing();
  const gameDetails = useMemo<TPublishingQuestionnaireGameDetails>(
    () => ({
      rootPlaceId: experience.rootPlaceId,
      name: experience.name ?? '',
      description: experience.description ?? '',
      genre: experience.genre,
      subgenre: experience.subgenre,
      isGenreLocked: experience.isGenreLocked,
      genreLockExpirationTime: experience.genreLockExpirationTime,
      onSaveStarted: actions.gameDetailsOperationStarted,
      onSaveCompleted: actions.gameDetailsOperationCompleted,
    }),
    [actions.gameDetailsOperationCompleted, actions.gameDetailsOperationStarted, experience],
  );
  return (
    <>
      {/* oxlint-disable-next-line rbx/no-unwrapped-react-text -- hosts render a questionnaire element, never text */}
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
        onHeadingChange,
        onGuidancePanelOpenChange,
        gameDetails,
      })}
    </>
  );
};

export default PublishingQuestionnaireStep;
