import React from 'react';
import { useFlag } from '@rbx/flags';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { enablePlayerSupportLegacyTicketDeletionNotice } from '@generated/flags/creatorGameops';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

const PlayerSupportLegacyTicketDeletionAlert: React.FunctionComponent<{
  className?: string;
}> = ({ className }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { ready, value: isEnabled } = useFlag(enablePlayerSupportLegacyTicketDeletionNotice);

  if (!ready || !isEnabled) {
    return null;
  }

  return (
    <Alert variant='Feedback' severity='Warning' hasCloseAffordance={false} className={className}>
      {tPendingTranslation(
        "As part of a system update, we'll delete tickets players submitted before Dec 11 on Jan 12. Reply to any you still need to handle by Jan 11. Deleted tickets will disappear from your inbox, archive, search, and exports, and any that are still open will close automatically. We've told players about this change. Tickets submitted on or after Dec 11 aren't affected.",
        'Temporary banner alerting creators that tickets created before a certain date will be deleted automatically.',
        translationKey(
          'Description.PlayerSupport.LegacyTicketDeletion',
          TranslationNamespace.PlayerFeedback,
        ),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
    </Alert>
  );
};

export default PlayerSupportLegacyTicketDeletionAlert;
