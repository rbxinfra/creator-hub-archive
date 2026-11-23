import type { FunctionComponent } from 'react';
import React, { useCallback, useState } from 'react';
import { V2Beta1ModerationStatus } from '@rbx/client-experience-guidelines-service/v1';
import { Alert } from '@rbx/foundation-ui';
import { useLocalization, useTranslation, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '../../constants/translationNamespaces';
import { useDetailedGuidelinesV2 } from '../../utils/queries';
import ModerationFeedbackDialog from './ModerationFeedbackDialog';

interface ModerationFeedbackAlertProps {
  universeId: number;
}

/** Warns that moderation rejected the rating and opens the moderator's feedback. */
const ModerationFeedbackAlert: FunctionComponent<ModerationFeedbackAlertProps> = ({
  universeId,
}) => {
  const { translate } = useTranslation();
  const { locale } = useLocalization();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const openDialog = useCallback(() => setIsDialogOpen(true), []);
  const closeDialog = useCallback(() => setIsDialogOpen(false), []);
  // Rendered after the host's guidelines request settles; don't refetch it if it failed.
  const { data: detailedGuidelines } = useDetailedGuidelinesV2(universeId, { retryOnMount: false });
  const moderation = detailedGuidelines?.moderation;

  if (!moderation || moderation.moderationStatus !== V2Beta1ModerationStatus.Rejected) {
    return null;
  }

  const submitBy = detailedGuidelines?.submitBy;
  return (
    <>
      <Alert
        severity='Warning'
        variant='Feedback'
        hasCloseAffordance={false}
        primaryActionLabel={translate('Action.ReviewModeratorFeedback')}
        onPrimaryAction={openDialog}>
        {submitBy
          ? translate('Description.ModerationBannerWillBeUnrated', {
              moderationGracePeriodEnd: new Intl.DateTimeFormat(locale ?? undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              }).format(new Date(submitBy)),
            })
          : translate('Description.ModerationBannerUnrated')}
      </Alert>
      <ModerationFeedbackDialog open={isDialogOpen} onClose={closeDialog} moderation={moderation} />
    </>
  );
};

export default withTranslation(ModerationFeedbackAlert, [
  TranslationNamespace.DeveloperQuestionnaire,
  // `Action.Close` for the feedback dialog's close button.
  TranslationNamespace.Controls,
]);
