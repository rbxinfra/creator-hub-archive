/* oxlint-disable rbx/no-hardcoded-translation-string -- Lifted verbatim from apps/creator-hub/modules/questionnaire during package extraction; pre-existing findings tracked for follow-up cleanup. */
import type { FunctionComponent } from 'react';
import React from 'react';
import type { V1Beta1ExperienceDescriptorUsage as ExperienceDescriptorUsage } from '@rbx/client-experience-guidelines-service/v1';
import { useTranslation } from '@rbx/intl';

export interface ModerationDescriptorMismatchProps {
  header: string;
  creatorUsage?: ExperienceDescriptorUsage;
  moderatorUsage?: ExperienceDescriptorUsage;
  moderatorReasoning?: string;
}

const ModerationDescriptorMismatch: FunctionComponent<
  React.PropsWithChildren<ModerationDescriptorMismatchProps>
> = ({ header, creatorUsage, moderatorUsage, moderatorReasoning }) => {
  const { translate } = useTranslation();

  const creatorUsageDisplayName = creatorUsage?.contains
    ? creatorUsage?.experienceDescriptor?.displayName
    : translate('Message.NotPresentDescriptorUsage');
  const moderatorUsageDisplayName = moderatorUsage?.contains
    ? moderatorUsage?.experienceDescriptor?.displayName
    : translate('Message.NotPresentDescriptorUsage');

  if (
    creatorUsageDisplayName === moderatorUsageDisplayName ||
    !creatorUsageDisplayName ||
    !moderatorUsageDisplayName
  ) {
    return null;
  }

  return (
    <li>
      <p className='text-body-medium content-default margin-none'>
        <strong>{header}</strong>
      </p>
      <ul>
        <li>
          <span className='text-body-medium content-default'>
            {translate('Message.YourSubmissionModeration')}: {creatorUsageDisplayName}
          </span>
        </li>
        <li>
          <span className='text-body-medium content-default'>
            {translate('Message.ModeratorFeedbackModeration')}: {moderatorUsageDisplayName}
          </span>
        </li>
        {/* TODO: Add translation string for feedback reasoning */}
        {moderatorReasoning && (
          <li>
            <span className='text-body-medium content-default'>
              Feedback reasoning: {moderatorReasoning}
            </span>
          </li>
        )}
      </ul>
    </li>
  );
};

export default ModerationDescriptorMismatch;
