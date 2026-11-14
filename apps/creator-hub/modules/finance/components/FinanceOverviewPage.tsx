import {
  type FunctionComponent,
  type ReactElement,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import { newTransactionsFlag } from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import IdentityRfiBanner from '@modules/creator-wallets/components/IdentityRfiBanner';
import {
  FinanceOverviewRoute,
  RobloxWalletRoute,
} from '@modules/creator-wallets/consts/robloxWalletRoutes';
import { isWalletSetupTaxSubmitted } from '@modules/creator-wallets/consts/walletSetupNavigation';
import { useOnboardingState } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import {
  getOnboardingStatus,
  isKycSubmitted,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import { canViewWalletOverview } from '@modules/creator-wallets/utils/onboardingLanding';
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
  const onboardingState = useOnboardingState(walletTarget, { staleTime: 0 });
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const { ready: isTransactionsFlagReady, value: showNewTransactionLinks } =
    useFlag(newTransactionsFlag);
  const retryOnboarding = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const isOverviewHidden =
    !onboardingState.isError &&
    onboardingState.data !== undefined &&
    !canViewWalletOverview(
      onboardingStatus,
      onboardingState.data.eligibility?.ineligible !== undefined,
    );
  // The cached state can predate an allowlist change, so only state fetched since mount redirects.
  // Restoring counts as a fetch but keeps the stored update time, so compare that to the mount time.
  const [mountedAt] = useState(Date.now);
  const shouldRedirect = isOverviewHidden && onboardingState.dataUpdatedAt >= mountedAt;
  useEffect(() => {
    if (shouldRedirect) {
      router.replace(RobloxWalletRoute).catch(() => undefined);
    }
  }, [shouldRedirect, router]);

  const isSelfOpenWallet = !walletTarget && isWalletAccountOpen(onboardingStatus);
  const isSelfKycSubmitted = !walletTarget && isKycSubmitted(onboardingStatus);
  const setupStatus = useWalletSetupStatus({ enabled: isSelfOpenWallet });
  const setupFlow = useWalletSetupFlow(setupStatus);
  const isSetupFinished = setupStatus.isSecurityOn && setupStatus.isTaxSubmitted;
  const isTaxReturnReady =
    isSelfOpenWallet && isSetupFinished && isWalletSetupTaxSubmitted(router.query);
  const dismissTaxReturn = useCallback(() => {
    router.replace(FinanceOverviewRoute, undefined, { shallow: true }).catch(() => undefined);
  }, [router]);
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

  if (onboardingState.isLoading || setupStatus.isLoading || isOverviewHidden) {
    return (
      <div className='flex min-height-[60vh] items-center justify-center'>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  if (onboardingState.isError) {
    return <LoadError onReload={retryOnboarding} />;
  }

  const viewProps = {
    showNewTransactionLinks: isTransactionsFlagReady && showNewTransactionLinks,
    walletTarget,
  };
  const isTaxUnderReview =
    isSelfOpenWallet && setupStatus.isTaxSubmitted && !setupStatus.isTaxComplete;
  let payoutPausedReason: PayoutPausedReason | undefined;
  if (isSelfOpenWallet && setupStatus.isTaxTreatyInfoRequired) {
    payoutPausedReason = 'taxTreaty';
  } else if (isSelfOpenWallet && setupStatus.isTaxActionRequired) {
    payoutPausedReason = 'taxIncomplete';
  } else if (isTaxUnderReview) {
    payoutPausedReason = 'taxUnderReview';
  }

  const isSecurityOff =
    isSelfOpenWallet && setupStatus.hasSecurityStatus && !setupStatus.isSecurityOn;

  let view: ReactElement;
  if (onboardingStatus === 'verified') {
    view = (
      <MaturedOverviewView
        {...viewProps}
        payoutPausedReason={payoutPausedReason}
        onTurnOnAccountSecurity={isSecurityOff ? setupFlow.openUnlock : undefined}
      />
    );
  } else if (onboardingStatus === 'accountCreated' && isSelfOpenWallet && isSetupFinished) {
    view = (
      <MaturedOverviewView
        {...viewProps}
        payoutPausedReason={payoutPausedReason}
        isWithdrawalLocked
      />
    );
  } else if (onboardingStatus === 'accountCreated') {
    view = <ActiveOverviewView {...viewProps} setup={activeSetup} />;
  } else {
    view = <UnverifiedOverviewView />;
  }

  return (
    <>
      {isSelfKycSubmitted ? <IdentityRfiBanner className='margin-bottom-large' /> : null}
      {view}
      {isSelfOpenWallet ? (
        <WalletSetupDialogs
          flow={setupFlow}
          isTaxReturnReady={isTaxReturnReady}
          onTaxReturnDismissed={dismissTaxReturn}
        />
      ) : null}
    </>
  );
};

export default withTranslation(FinanceOverviewPage, [TranslationNamespace.Wallet]);
