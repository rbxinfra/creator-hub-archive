import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import { useOnboardingState } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { getOnboardingStatus } from '@modules/creator-wallets/types/creatorWalletsApi';
import {
  useWalletSetupFlow,
  type WalletSetupFlow,
} from '@modules/finance/components/setup/useWalletSetupFlow';
import { useWalletSetupStatus } from '@modules/finance/hooks/useWalletSetupStatus';

export type TaxEditSecurityLock = {
  /** True when the signed-in creator has a verified Roblox Wallet. */
  hasVerifiedWallet: boolean;
  /** True when a verified wallet's account security is off, so tax information can't be edited. */
  isLocked: boolean;
  isLoading: boolean;
  setupFlow: WalletSetupFlow;
};

/**
 * Mirrors the wallet's transfer and payout lock: once a creator has a verified wallet, turning off
 * account security also blocks editing tax information until it is back on.
 */
export const useTaxEditSecurityLock = (): TaxEditSecurityLock => {
  const { ready: isWalletFlagReady, value: isWalletFlagEnabled } = useFlag(newCreatorWallets);
  const isWalletEnabled = isWalletFlagReady && isWalletFlagEnabled;
  // A cached pre-verification status would leave the lock off after security is turned off.
  const onboardingState = useOnboardingState(undefined, { enabled: isWalletEnabled, staleTime: 0 });
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const hasVerifiedWallet = isWalletEnabled && onboardingStatus === 'verified';
  const setupStatus = useWalletSetupStatus({ enabled: hasVerifiedWallet });
  const setupFlow = useWalletSetupFlow(setupStatus);

  return {
    hasVerifiedWallet,
    // Like the wallet overview's alert, a failed security lookup leaves editing available.
    isLocked: hasVerifiedWallet && setupStatus.hasSecurityStatus && !setupStatus.isSecurityOn,
    isLoading:
      !isWalletFlagReady || (isWalletEnabled && onboardingState.isLoading) || setupStatus.isLoading,
    setupFlow,
  };
};
