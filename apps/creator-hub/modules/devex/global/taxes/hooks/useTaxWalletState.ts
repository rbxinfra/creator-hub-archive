import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import {
  isAwaitingPersonalTaxVerdict,
  useOnboardingState,
} from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import {
  getOnboardingStatus,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import {
  useWalletSetupFlow,
  type WalletSetupFlow,
} from '@modules/finance/components/setup/useWalletSetupFlow';
import { useWalletSetupStatus } from '@modules/finance/hooks/useWalletSetupStatus';
import { useTaxSubmissionStatus } from './useTaxSubmissionStatus';

export type TaxWalletState = {
  /** True when the signed-in creator has a verified Roblox Wallet. */
  hasVerifiedWallet: boolean;
  tax: ReturnType<typeof useTaxSubmissionStatus>;
  /** True when a verified wallet's account security is off, so tax information can't be edited. */
  isLocked: boolean;
  isLoading: boolean;
  setupFlow: WalletSetupFlow;
};

/**
 * Mirrors the wallet's transfer and payout lock: once a creator has a verified wallet, turning off
 * account security also blocks editing tax information until it is back on.
 */
export const useTaxWalletState = (): TaxWalletState => {
  const { ready: isWalletFlagReady, value: isWalletFlagEnabled } = useFlag(newCreatorWallets);
  const isWalletEnabled = isWalletFlagReady && isWalletFlagEnabled;
  // A cached pre-verification status would leave the lock off after security is turned off.
  const onboardingState = useOnboardingState(undefined, {
    enabled: isWalletEnabled,
    requireLiveTaxVerdict: true,
  });
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const hasVerifiedWallet = isWalletEnabled && onboardingStatus === 'verified';
  const tax = useTaxSubmissionStatus({
    showInvalidTaxInfo: isWalletFlagReady
      ? isWalletFlagEnabled
        ? onboardingState.data?.showInvalidTaxInfo
        : false
      : undefined,
    hasOpenWallet: isWalletAccountOpen(onboardingStatus),
    refetchWallet: isWalletEnabled ? onboardingState.refetch : undefined,
  });
  const setupStatus = useWalletSetupStatus({ enabled: hasVerifiedWallet, tax });
  const setupFlow = useWalletSetupFlow(setupStatus);

  return {
    hasVerifiedWallet,
    tax,
    // Like the wallet overview's alert, a failed security lookup leaves editing available.
    isLocked: hasVerifiedWallet && setupStatus.hasSecurityStatus && !setupStatus.isSecurityOn,
    isLoading:
      !isWalletFlagReady ||
      (isWalletEnabled &&
        (onboardingState.isLoading || isAwaitingPersonalTaxVerdict(onboardingState))) ||
      setupStatus.isLoading,
    setupFlow,
  };
};
