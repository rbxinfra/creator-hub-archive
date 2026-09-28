import { type FunctionComponent, useCallback, useMemo } from 'react';
import { useRouter } from 'next/router';
import { useFlag } from '@rbx/flags';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  creatorWalletsOverviewPreview,
  newTransactionsFlag,
} from '@generated/flags/creatorBusiness';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  useOnboardingState,
  useWalletBalance,
} from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { getOnboardingStatus } from '@modules/creator-wallets/types/creatorWalletsApi';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import ActiveOverviewView from './views/ActiveOverviewView';
import MaturedOverviewView from './views/MaturedOverviewView';
import UnverifiedOverviewView from './views/UnverifiedOverviewView';

const FinanceOverviewContent: FunctionComponent<{
  isVerifiedPreview: boolean;
  loadingLabel: string;
}> = ({ isVerifiedPreview, loadingLabel }) => {
  const currentGroup = useCurrentGroup();
  const walletTarget = useMemo(
    () => (currentGroup ? { groupId: String(currentGroup.id) } : undefined),
    [currentGroup],
  );
  const onboardingState = useOnboardingState(walletTarget);
  const onboardingStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const isAccountCreated = onboardingStatus === 'accountCreated';
  const walletBalance = useWalletBalance(walletTarget, {
    enabled: isAccountCreated || isVerifiedPreview,
  });
  const { ready: isTransactionsFlagReady, value: showNewTransactionLinks } =
    useFlag(newTransactionsFlag);
  const retryOnboarding = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const retryBalance = useCallback(() => {
    walletBalance.refetch().catch(() => undefined);
  }, [walletBalance]);

  if (!isVerifiedPreview && onboardingState.isLoading) {
    return (
      <div className='flex min-height-[60vh] items-center justify-center'>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  if (!isVerifiedPreview && onboardingState.isError) {
    return <LoadError onReload={retryOnboarding} />;
  }

  if (!isVerifiedPreview && !isAccountCreated) {
    return <UnverifiedOverviewView />;
  }

  if (walletBalance.isLoading) {
    return (
      <div className='flex min-height-[60vh] items-center justify-center'>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  if (walletBalance.isError || !walletBalance.data) {
    return <LoadError onReload={retryBalance} />;
  }

  const viewProps = {
    balanceData: walletBalance.data,
    showNewTransactionLinks: isTransactionsFlagReady && showNewTransactionLinks,
    walletTarget,
  };

  return isVerifiedPreview ? (
    <MaturedOverviewView {...viewProps} />
  ) : (
    <ActiveOverviewView {...viewProps} />
  );
};

const FinanceOverviewPage: FunctionComponent = () => {
  const router = useRouter();
  const isVerifiedPreviewRequested = router.query.state === 'verified';
  const { ready, value: isPreviewEnabled } = useFlag(creatorWalletsOverviewPreview);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const loadingLabel = tPendingTranslation(
    'Loading wallet overview',
    'Accessible label while the wallet finance overview loads.',
    translationKey('Label.LoadingOverview', TranslationNamespace.Wallet),
  );

  if (isVerifiedPreviewRequested && !ready) {
    return (
      <div className='flex min-height-[60vh] items-center justify-center'>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  return (
    <FinanceOverviewContent
      isVerifiedPreview={ready && isPreviewEnabled && isVerifiedPreviewRequested}
      loadingLabel={loadingLabel}
    />
  );
};

export default withTranslation(FinanceOverviewPage, [TranslationNamespace.Wallet]);
