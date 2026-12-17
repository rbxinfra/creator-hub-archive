import {
  type FunctionComponent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/router';
import { CreatorTaxRestrictionState, type WalletCapabilityFlags } from '@rbx/creator-wallets/core';
import { useFlag } from '@rbx/flags';
import { ProgressCircle, Snackbar } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { newTransactionsFlag, walletRfiCenter } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TaxOnboardingStatus } from '@modules/clients/creatorTaxApi';
import {
  FinanceOverviewRoute,
  isWalletRfiSubmitted,
  RobloxWalletRoute,
} from '@modules/creator-wallets/consts/robloxWalletRoutes';
import { isWalletSetupTaxSubmitted } from '@modules/creator-wallets/consts/walletSetupNavigation';
import {
  isAwaitingPersonalTaxVerdict,
  useOnboardingState,
  useTaxRestrictionState,
} from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { useOpenWalletRfis } from '@modules/creator-wallets/hooks/useWalletRfi';
import {
  getOnboardingStatus,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import { canViewWalletOverview } from '@modules/creator-wallets/utils/onboardingLanding';
import { useTaxSubmissionStatus } from '@modules/devex/global/taxes/hooks/useTaxSubmissionStatus';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { useWalletSetupStatus } from '../hooks/useWalletSetupStatus';
import { useWalletSetupFlow } from './setup/useWalletSetupFlow';
import WalletSetupDialogs from './setup/WalletSetupDialogs';
import type { PayoutPausedReason } from './UpcomingWalletPayoutCard';
import ActiveOverviewView, { type ActiveOverviewSetup } from './views/ActiveOverviewView';
import MaturedOverviewView from './views/MaturedOverviewView';
import UnverifiedOverviewView from './views/UnverifiedOverviewView';

type BuyRobuxLockInputs = {
  isSelfOpenWallet: boolean;
  onboardingStatus: ReturnType<typeof getOnboardingStatus>;
  walletCapabilityFlags: WalletCapabilityFlags | undefined;
  isTaxComplete: boolean;
  isSecurityOff: boolean;
};

/**
 * Whether Buy Robux is unavailable for a self wallet.
 *
 * Account security gates Robux only, not every wallet purchase, so it is checked here rather
 * than in the Financial Policies verdict. Payments enforces the same rule at checkout.
 *
 * The wallet backend evaluates the purchase against Financial Policies. The field is
 * optional in the contract so presence survives the wire: absent means this build did not
 * evaluate the purchase or the backend lookup failed, and the page falls back to the setup
 * status it already has. Present means the backend answered, and only `true` allows a purchase.
 */
export function isBuyRobuxLocked({
  isSelfOpenWallet,
  onboardingStatus,
  walletCapabilityFlags: flags,
  isTaxComplete,
  isSecurityOff,
}: BuyRobuxLockInputs): boolean {
  if (!isSelfOpenWallet) {
    return false;
  }
  if (isSecurityOff) {
    return true;
  }
  const purchaseVerdict = flags?.evaluateWalletPurchaseEligibility;
  if (purchaseVerdict !== undefined) {
    return !purchaseVerdict;
  }
  /*
    No verdict: fall back to setup. A wallet that has not finished setup cannot buy. A verified
    wallet stays unlocked, matching the tax service's "initial form done" semantics, so a
    replacement form under review still buys.
  */
  return onboardingStatus !== 'verified' && !isTaxComplete;
}

/**
 * Whether Transfer is unavailable because the wallet can't withdraw. Applies to verified self and
 * group wallets alike, since the backend evaluates withdrawals for both.
 *
 * The wallet backend evaluates the withdrawal against Financial Policies and intentionally hides
 * the reason. Only an explicit `false` locks: absent means the backend did not evaluate it, and
 * the withdrawal service still enforces the policy when a transfer is submitted.
 */
export function isTransferLocked(flags: WalletCapabilityFlags | undefined): boolean {
  return flags?.evaluateWithdrawalEligibility === false;
}

type PayoutPausedInputs = {
  /** Undefined while the restriction state is loading or unavailable. */
  restrictionState: CreatorTaxRestrictionState | undefined;
  isTaxActionRequired: boolean;
  isTaxTreatyInfoRequired: boolean;
  isTaxUnderReview: boolean;
};

/**
 * Why the self wallet's payout is paused, if it is.
 *
 * Tax-service's restriction case decides whether payouts are paused; the tax onboarding status only
 * picks the copy. If the restriction state can't be read, the page falls back to the tax onboarding
 * status.
 */
export function getPayoutPausedReason({
  restrictionState,
  isTaxActionRequired,
  isTaxTreatyInfoRequired,
  isTaxUnderReview,
}: PayoutPausedInputs): PayoutPausedReason | undefined {
  if (restrictionState === CreatorTaxRestrictionState.NotRestricted) {
    return undefined;
  }
  if (isTaxTreatyInfoRequired) {
    return 'taxTreaty';
  }
  if (isTaxUnderReview) {
    return 'taxUnderReview';
  }
  if (
    restrictionState === CreatorTaxRestrictionState.PaymentPaused ||
    restrictionState === CreatorTaxRestrictionState.PaymentBlocked ||
    isTaxActionRequired
  ) {
    return 'taxIncomplete';
  }
  return undefined;
}

const FinanceOverviewPage: FunctionComponent = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const loadingLabel = tPendingTranslation(
    'Loading wallet overview',
    'Accessible label while the wallet finance overview loads.',
    translationKey('Label.LoadingOverview', TranslationNamespace.Wallet),
  );
  const router = useRouter();
  const currentGroup = useCurrentGroup();
  const walletTarget = useMemo(
    () => (currentGroup ? { groupId: String(currentGroup.id) } : undefined),
    [currentGroup],
  );
  const onboardingState = useOnboardingState(walletTarget, {
    staleTime: 0,
    requireLiveTaxVerdict: !walletTarget,
  });
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const { ready: isTransactionsFlagReady, value: showNewTransactionLinks } =
    useFlag(newTransactionsFlag);
  const retryOnboarding = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const isOverviewHidden =
    onboardingState.data !== undefined &&
    !canViewWalletOverview(
      onboardingStatus,
      onboardingState.data.eligibility?.ineligible !== undefined,
    );
  // The cached state can predate an allowlist change, so only state fetched since mount redirects.
  // Restoring counts as a fetch but keeps the stored update time, so compare that to the mount time.
  const [mountedAt] = useState(Date.now);
  const shouldRedirect =
    !onboardingState.isError && isOverviewHidden && onboardingState.dataUpdatedAt >= mountedAt;
  useEffect(() => {
    if (shouldRedirect) {
      router.replace(RobloxWalletRoute).catch(() => undefined);
    }
  }, [shouldRedirect, router]);

  const isSelfOpenWallet = !walletTarget && isWalletAccountOpen(onboardingStatus);
  const taxRestriction = useTaxRestrictionState({
    enabled: isSelfOpenWallet,
    refetchOnWindowFocus: 'always',
  });
  const { refetch: refetchOnboarding } = onboardingState;
  const { refetch: refetchRestriction } = taxRestriction;
  const refetchWallet = useCallback(
    (options: { cancelRefetch: boolean }) =>
      Promise.all([refetchOnboarding(options), refetchRestriction(options)]),
    [refetchOnboarding, refetchRestriction],
  );
  const tax = useTaxSubmissionStatus({
    enabled: isSelfOpenWallet,
    showInvalidTaxInfo: onboardingState.data?.showInvalidTaxInfo,
    hasOpenWallet: isSelfOpenWallet,
    refetchWallet,
  });
  const setupStatus = useWalletSetupStatus({ enabled: isSelfOpenWallet, tax });
  const setupFlow = useWalletSetupFlow(setupStatus);
  const isSetupFinished = setupStatus.isSecurityOn && setupStatus.isTaxSubmitted;
  const isTaxReturnReady =
    isSelfOpenWallet && isSetupFinished && isWalletSetupTaxSubmitted(router.query);
  // Drops a one-time `?walletSetup=` or `?walletRfi=` confirmation from the URL.
  const clearOverviewQuery = useCallback(() => {
    router.replace(FinanceOverviewRoute, undefined, { shallow: true }).catch(() => undefined);
  }, [router]);
  // The banner is best effort: a failed status read leaves the overview as it was.
  const { ready: isRfiCenterFlagReady, value: isRfiCenterEnabled } = useFlag(walletRfiCenter);
  // Gates what is shown as well as the fetch, since the cached list outlives a flag turned off.
  const showRfiCenter = isSelfOpenWallet && isRfiCenterFlagReady && isRfiCenterEnabled;
  const { openKinds: openRfiKinds } = useOpenWalletRfis({ enabled: showRfiCenter });
  const hasOpenRfi = showRfiCenter && openRfiKinds.length > 0;
  const isRfiSubmitted = showRfiCenter && isWalletRfiSubmitted(router.query);
  const isSecurityOff =
    isSelfOpenWallet && setupStatus.hasSecurityStatus && !setupStatus.isSecurityOn;
  const walletCapabilityFlags = onboardingState.data?.walletCapabilityFlags;
  const buyRobuxLocked = isBuyRobuxLocked({
    isSelfOpenWallet,
    onboardingStatus,
    walletCapabilityFlags,
    isTaxComplete: setupStatus.isTaxComplete,
    isSecurityOff,
  });
  const activeSetup = useMemo<ActiveOverviewSetup | undefined>(
    () =>
      isSelfOpenWallet
        ? {
            isSecurityOn: setupStatus.isSecurityOn,
            isTaxSubmitted: setupStatus.isTaxSubmitted,
            isError: setupStatus.isError,
            onRetry: setupStatus.retry,
            onStart: setupFlow.openSetup,
          }
        : undefined,
    [
      isSelfOpenWallet,
      setupFlow.openSetup,
      setupStatus.isError,
      setupStatus.isSecurityOn,
      setupStatus.isTaxSubmitted,
      setupStatus.retry,
    ],
  );

  if (
    onboardingState.isError &&
    (!onboardingState.data ||
      isOverviewHidden ||
      (!walletTarget && onboardingState.data.showInvalidTaxInfo === undefined))
  ) {
    return <LoadError onReload={retryOnboarding} />;
  }

  if (
    onboardingState.isLoading ||
    (!walletTarget && isAwaitingPersonalTaxVerdict(onboardingState)) ||
    setupStatus.isLoading ||
    isOverviewHidden
  ) {
    return (
      <div className='flex min-height-[60vh] items-center justify-center'>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  const viewProps = {
    showNewTransactionLinks: isTransactionsFlagReady && showNewTransactionLinks,
    walletTarget,
  };
  const payoutPausedReason = isSelfOpenWallet
    ? getPayoutPausedReason({
        restrictionState: taxRestriction.data?.state,
        isTaxActionRequired: setupStatus.isTaxActionRequired,
        isTaxTreatyInfoRequired: setupStatus.isTaxTreatyInfoRequired,
        isTaxUnderReview: tax.status === TaxOnboardingStatus.InReview,
      })
    : undefined;
  // Only until this page's first read settles. A failed read is retried when the paused dialog
  // mounts, and treating that retry as loading would swap the card for the skeleton and unmount the
  // dialog in a loop. A failure cached from an earlier visit has no data, so it waits for a new read.
  const isPayoutStatusLoading =
    isSelfOpenWallet && taxRestriction.data === undefined && !taxRestriction.isFetchedAfterMount;

  let view: ReactElement;
  if (onboardingStatus === 'verified') {
    view = (
      <MaturedOverviewView
        {...viewProps}
        payoutPausedReason={payoutPausedReason}
        isPayoutStatusLoading={isPayoutStatusLoading}
        onTurnOnAccountSecurity={isSecurityOff ? setupFlow.openUnlock : undefined}
        hasOpenRfi={hasOpenRfi}
        isBuyRobuxLocked={buyRobuxLocked}
        isTransferLocked={isTransferLocked(walletCapabilityFlags)}
      />
    );
  } else if (onboardingStatus === 'accountCreated' && isSelfOpenWallet && isSetupFinished) {
    view = (
      <MaturedOverviewView
        {...viewProps}
        payoutPausedReason={payoutPausedReason}
        isPayoutStatusLoading={isPayoutStatusLoading}
        isWithdrawalLocked
        hasOpenRfi={hasOpenRfi}
        isBuyRobuxLocked={buyRobuxLocked}
      />
    );
  } else if (onboardingStatus === 'accountCreated') {
    view = <ActiveOverviewView {...viewProps} setup={activeSetup} hasOpenRfi={hasOpenRfi} />;
  } else {
    view = <UnverifiedOverviewView />;
  }

  return (
    <>
      {view}
      {isSelfOpenWallet ? (
        <WalletSetupDialogs
          flow={setupFlow}
          isTaxReturnReady={isTaxReturnReady}
          onTaxReturnDismissed={clearOverviewQuery}
        />
      ) : null}
      {isRfiSubmitted ? (
        <Snackbar
          title={tPendingTranslation(
            "Thanks, we're reviewing your information",
            'Confirmation shown on the finance overview after the creator answers a request for information.',
            translationKey('Message.WalletRfiSubmitted', TranslationNamespace.Wallet),
          )}
          onClose={clearOverviewQuery}
        />
      ) : null}
    </>
  );
};

export default withTranslation(FinanceOverviewPage, [TranslationNamespace.Wallet]);
