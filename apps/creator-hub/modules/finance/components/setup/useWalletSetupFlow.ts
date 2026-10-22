import { useCallback, useEffect, useState } from 'react';
import { getAccountSecurityUrl } from '@modules/miscellaneous/urls/www';
import type { WalletSetupStatus } from '../../hooks/useWalletSetupStatus';
import type { SecurityMethodDialogVariant } from './SecurityMethodDialog';
import type { SecurityOnDialogVariant } from './SecurityOnDialog';

export type WalletSetupDialogState =
  | { kind: 'none' }
  | { kind: 'securityMethod'; variant: SecurityMethodDialogVariant; showReturnWarning: boolean }
  | { kind: 'securityOn'; variant: SecurityOnDialogVariant }
  | { kind: 'walletReady' };

const NO_DIALOG: WalletSetupDialogState = { kind: 'none' };

export type WalletSetupFlow = {
  dialog: WalletSetupDialogState;
  /** Opens the next setup step. Account security takes priority over tax information. */
  openSetup: () => void;
  /** Opens the dialog that asks a verified creator to turn account security back on. */
  openUnlock: () => void;
  continueToAccountSecurity: () => void;
  closeDialog: () => void;
};

export const useWalletSetupFlow = (status: WalletSetupStatus): WalletSetupFlow => {
  const [dialog, setDialog] = useState<WalletSetupDialogState>(NO_DIALOG);
  const [awaitingSecurity, setAwaitingSecurity] = useState<SecurityMethodDialogVariant | null>(
    null,
  );
  const {
    isSecurityOn,
    isTaxSubmitted,
    refetchSecurity,
    startSecurityPolling,
    stopSecurityPolling,
  } = status;

  const openSetup = useCallback(() => {
    setAwaitingSecurity(null);
    if (!isSecurityOn) {
      setDialog({ kind: 'securityMethod', variant: 'setup', showReturnWarning: false });
    } else if (!isTaxSubmitted) {
      setDialog({ kind: 'securityOn', variant: 'nextTax' });
    }
  }, [isSecurityOn, isTaxSubmitted]);

  const openUnlock = useCallback(() => {
    setAwaitingSecurity(null);
    setDialog({ kind: 'securityMethod', variant: 'unlock', showReturnWarning: false });
  }, []);

  const closeDialog = useCallback(() => {
    setDialog(NO_DIALOG);
    setAwaitingSecurity(null);
    stopSecurityPolling();
  }, [stopSecurityPolling]);

  const continueToAccountSecurity = useCallback(() => {
    if (dialog.kind !== 'securityMethod') {
      return;
    }
    window.open(getAccountSecurityUrl(), '_blank', 'noopener,noreferrer');
    setAwaitingSecurity(dialog.variant);
    startSecurityPolling();
  }, [dialog, startSecurityPolling]);

  useEffect(() => {
    if (awaitingSecurity === null) {
      return undefined;
    }
    let isCancelled = false;
    const handleFocus = () => {
      refetchSecurity()
        .then((isOn) => {
          if (isCancelled || isOn) {
            return;
          }
          setDialog((current) =>
            current.kind === 'securityMethod' ? { ...current, showReturnWarning: true } : current,
          );
        })
        .catch(() => undefined);
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      isCancelled = true;
      window.removeEventListener('focus', handleFocus);
    };
  }, [awaitingSecurity, refetchSecurity]);

  return {
    dialog: getSecuredDialog(awaitingSecurity, isSecurityOn, isTaxSubmitted) ?? dialog,
    openSetup,
    openUnlock,
    continueToAccountSecurity,
    closeDialog,
  };
};

/** Once security turns on after Continue, the flow moves to the next step without a new action. */
const getSecuredDialog = (
  awaitingSecurity: SecurityMethodDialogVariant | null,
  isSecurityOn: boolean,
  isTaxSubmitted: boolean,
): WalletSetupDialogState | null => {
  if (awaitingSecurity === null || !isSecurityOn) {
    return null;
  }
  if (awaitingSecurity === 'unlock') {
    return { kind: 'securityOn', variant: 'unlocked' };
  }
  return isTaxSubmitted ? { kind: 'walletReady' } : { kind: 'securityOn', variant: 'nextTax' };
};
