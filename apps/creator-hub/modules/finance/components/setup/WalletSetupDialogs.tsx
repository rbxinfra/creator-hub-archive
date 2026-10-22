import React, { useCallback, useState } from 'react';
import { Snackbar } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { WalletSetupTaxSubmissionHref } from '@modules/creator-wallets/consts/walletSetupNavigation';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import SecurityMethodDialog from './SecurityMethodDialog';
import SecurityOnDialog from './SecurityOnDialog';
import type { WalletSetupFlow } from './useWalletSetupFlow';
import WalletReadyDialog from './WalletReadyDialog';

type WalletSetupDialogsProps = {
  flow: WalletSetupFlow;
  /** True when the creator just came back from submitting tax information with security on. */
  isTaxReturnReady: boolean;
  onTaxReturnDismissed: () => void;
};

const WalletSetupDialogs: React.FC<WalletSetupDialogsProps> = ({
  flow,
  isTaxReturnReady,
  onTaxReturnDismissed,
}) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const [isTaxSnackbarDismissed, setIsTaxSnackbarDismissed] = useState(false);
  const { dialog, closeDialog, continueToAccountSecurity } = flow;
  const onOpenChange = (open: boolean) => {
    if (!open) {
      closeDialog();
    }
  };
  const isWalletReadyOpen = dialog.kind === 'walletReady' || isTaxReturnReady;
  const closeWalletReady = useCallback(() => {
    closeDialog();
    if (isTaxReturnReady) {
      onTaxReturnDismissed();
    }
  }, [closeDialog, isTaxReturnReady, onTaxReturnDismissed]);

  return (
    <>
      {/* Mounted only while open so each visit starts with no method selected. */}
      {dialog.kind === 'securityMethod' ? (
        <SecurityMethodDialog
          open
          variant={dialog.variant}
          showReturnWarning={dialog.showReturnWarning}
          onOpenChange={onOpenChange}
          onContinue={continueToAccountSecurity}
        />
      ) : null}
      <SecurityOnDialog
        open={dialog.kind === 'securityOn'}
        variant={dialog.kind === 'securityOn' ? dialog.variant : 'nextTax'}
        taxHref={WalletSetupTaxSubmissionHref}
        onOpenChange={onOpenChange}
      />
      <WalletReadyDialog open={isWalletReadyOpen} onClose={closeWalletReady} />
      {isTaxReturnReady && !isTaxSnackbarDismissed ? (
        <Snackbar
          title={tPendingTranslation(
            'Tax information completed',
            'Confirmation shown after the creator submits tax information during wallet setup.',
            translationKey('Message.TaxInformationCompleted', TranslationNamespace.Wallet),
          )}
          onClose={() => setIsTaxSnackbarDismissed(true)}
        />
      ) : null}
    </>
  );
};

export default withTranslation(WalletSetupDialogs, [TranslationNamespace.Wallet]);
