import React, { type FunctionComponent } from 'react';
import { getProductionCreatorHubUrl, type TBuildTarget } from '@rbx/env-utils';
import { Alert } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { CreatorAccountTooYoungTranslationKey } from './game-details/configureUniverseErrorUtils';
import { InviteAgeRequirementTranslationKey } from './utils/inviteErrorUtils';

type TPublishingErrorAlertProps = {
  translationKey: string;
};

const CreationsNamespace = 'CreatorDashboard.Creations';
const PublishingNamespace = 'CreatorDashboard.Publishing';
const ConfigureItemNamespace = 'CreatorDashboard.ConfigureItem';
const PublicEligibilityUrl = `${getProductionCreatorHubUrl(
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- build-time env injection
  process.env.buildTarget as TBuildTarget,
)}/docs/production/publishing/publish-experiences-and-places#make-experience-public`;

const StripPublicEligibilityLinkTag = {
  opening: 'publicEligibilityLinkStart',
  closing: 'publicEligibilityLinkEnd',
  content: () => null,
};

const PublishingErrorAlert: FunctionComponent<TPublishingErrorAlertProps> = ({
  translationKey,
}) => {
  const { translate, translateHTML } = useTranslationWithNamespace(CreationsNamespace);
  const { translate: translatePublishing } = useTranslationWithNamespace(PublishingNamespace);
  const { translate: translateConfigureItem } = useTranslationWithNamespace(ConfigureItemNamespace);

  if (translationKey === CreatorAccountTooYoungTranslationKey) {
    return (
      <Alert
        severity='Error'
        variant='Feedback'
        hasCloseAffordance={false}
        primaryActionLabel={translateConfigureItem('Action.View')}
        primaryActionLinkTarget={
          <a href={PublicEligibilityUrl} target='_blank' rel='noopener noreferrer'>
            {translateConfigureItem('Action.View')}
          </a>
        }>
        {translateHTML(translationKey, [StripPublicEligibilityLinkTag])}
      </Alert>
    );
  }

  return (
    <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
      {translationKey === InviteAgeRequirementTranslationKey
        ? translatePublishing(translationKey)
        : translate(translationKey)}
    </Alert>
  );
};

export default PublishingErrorAlert;
