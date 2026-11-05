'use client';

import React from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type AccountSecurityOffAlertProps = {
  onTurnOn: () => void;
};

/**
 * Shown on a verified wallet after the creator turns off 2-step verification; withdrawals and
 * payouts are blocked until it is back on.
 *
 * Figma: 37116:115634.
 */
const AccountSecurityOffAlert: React.FC<AccountSecurityOffAlertProps> = ({ onTurnOn }) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Alert
      variant='Feedback'
      severity='Error'
      hasCloseAffordance={false}
      primaryActionLabel={tPendingTranslation(
        'Turn on account security',
        'Link that opens the dialog for turning account security back on.',
        translationKey('Action.TurnOnAccountSecurity', TranslationNamespace.Wallet),
      )}
      onPrimaryAction={onTurnOn}>
      <span className='flex flex-col'>
        <span className='text-title-medium'>
          {tPendingTranslation(
            'Your wallet is partially locked because account security is off',
            'Alert title shown when a verified wallet is locked because account security is off.',
            translationKey('Heading.WalletLockedSecurityOff', TranslationNamespace.Wallet),
          )}
        </span>
        <span>
          {tPendingTranslation(
            "Transfers and payouts aren't available until you turn it back on.",
            'Alert body shown when a verified wallet is locked because account security is off.',
            translationKey('Description.WalletLockedSecurityOff', TranslationNamespace.Wallet),
          )}
        </span>
      </span>
    </Alert>
  );
};

export default withTranslation(AccountSecurityOffAlert, [TranslationNamespace.Wallet]);
