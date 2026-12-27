import React from 'react';
import { Alert } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { WalletRfiCenterRoute } from '@modules/creator-wallets/consts/robloxWalletRoutes';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';

/**
 * Shown on the finance overview when a creator with an open wallet has a request for information
 * to answer. Links to the RFI Center, where the request is answered.
 */
const WalletRfiAlert: React.FC = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return (
    <Alert
      variant='Feedback'
      severity='Warning'
      hasCloseAffordance={false}
      primaryActionLabel={tPendingTranslation(
        'Go to RFI Center',
        'Link on the finance overview that opens the page where the creator answers a request for information.',
        translationKey('Action.GoToRfiCenter', TranslationNamespace.Wallet),
      )}
      primaryActionHref={WalletRfiCenterRoute}>
      <span className='flex flex-col'>
        <span className='text-title-medium'>
          {tPendingTranslation(
            'We need more information about your wallet',
            'Alert title on the finance overview when the creator has a request for information to answer.',
            translationKey('Heading.WalletRfiActionRequired', TranslationNamespace.Wallet),
          )}
        </span>
        <span>
          {tPendingTranslation(
            'Answer the request to avoid interruptions to your transfers and payouts.',
            'Alert body on the finance overview when the creator has a request for information to answer.',
            translationKey('Description.WalletRfiActionRequired', TranslationNamespace.Wallet),
          )}
        </span>
      </span>
    </Alert>
  );
};

export default withTranslation(WalletRfiAlert, [TranslationNamespace.Wallet]);
