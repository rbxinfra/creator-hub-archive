import React from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/** Shown on the finance overview while wallet payouts are paused for all creators. */
const PayoutsPausedAlert: React.FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Alert variant='Feedback' severity='Error' hasCloseAffordance={false}>
      {tPendingTranslation(
        'Payouts are currently paused and will resume automatically once the pause is lifted.',
        'Alert shown on the finance overview while wallet payouts are paused for all creators.',
        translationKey('Description.PayoutsPaused', TranslationNamespace.Wallet),
      )}
    </Alert>
  );
};

export default withTranslation(PayoutsPausedAlert, [TranslationNamespace.Wallet]);
