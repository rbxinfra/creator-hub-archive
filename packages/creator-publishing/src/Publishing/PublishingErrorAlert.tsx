import React, { type FunctionComponent, type ReactNode } from 'react';
import { getProductionCreatorHubUrl, type TBuildTarget } from '@rbx/env-utils';
import { Alert, Link } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { CreatorAccountTooYoungTranslationKey } from './game-details/configureUniverseErrorUtils';
import { InviteAgeRequirementTranslationKey } from './utils/inviteErrorUtils';

type TPublishingErrorAlertProps = {
  translationKey: string;
};

const CreationsNamespace = 'CreatorDashboard.Creations';
const PublishingNamespace = 'CreatorDashboard.Publishing';
const PublicEligibilityUrl = `${getProductionCreatorHubUrl(
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- build-time env injection
  process.env.buildTarget as TBuildTarget,
)}/docs/production/publishing/publish-experiences-and-places#make-experience-public`;
const PublicEligibilityLinkTag = {
  opening: 'publicEligibilityLinkStart',
  closing: 'publicEligibilityLinkEnd',
  content: (content: ReactNode) => (
    <Link
      href={PublicEligibilityUrl}
      target='_blank'
      rel='noopener noreferrer'
      variant='Inline'
      underline='always'
      isExternal={false}>
      {content}
    </Link>
  ),
};

const PublishingErrorAlert: FunctionComponent<TPublishingErrorAlertProps> = ({
  translationKey,
}) => {
  const { translate, translateHTML } = useTranslationWithNamespace(CreationsNamespace);
  const { translate: translatePublishing } = useTranslationWithNamespace(PublishingNamespace);

  return (
    <Alert severity='Error' variant='Feedback' hasCloseAffordance={false}>
      {translationKey === CreatorAccountTooYoungTranslationKey
        ? translateHTML(translationKey, [PublicEligibilityLinkTag])
        : translationKey === InviteAgeRequirementTranslationKey
          ? translatePublishing(translationKey)
          : translate(translationKey)}
    </Alert>
  );
};

export default PublishingErrorAlert;
