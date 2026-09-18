import { type FunctionComponent, useCallback, useMemo } from 'react';
import { useFlag } from '@rbx/flags';
import { ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { newTransactionsFlag } from '@generated/flags/creatorBusiness';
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
import UnverifiedOverviewView from './views/UnverifiedOverviewView';

const FinanceOverviewPage: FunctionComponent = () => {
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
  const walletBalance = useWalletBalance(walletTarget, { enabled: isAccountCreated });
  const { ready: isTransactionsFlagReady, value: showNewTransactionLinks } =
    useFlag(newTransactionsFlag);
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const loadingLabel = tPendingTranslation(
    'Loading wallet overview',
    'Accessible label while the wallet finance overview loads.',
    translationKey('Label.LoadingOverview', TranslationNamespace.Wallet),
  );
  const retryOnboarding = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const retryBalance = useCallback(() => {
    walletBalance.refetch().catch(() => undefined);
  }, [walletBalance]);

  if (onboardingState.isLoading) {
    return (
      <div className='flex items-center justify-center' style={{ minHeight: '60vh' }}>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  if (onboardingState.isError) {
    return <LoadError onReload={retryOnboarding} />;
  }

  if (!isAccountCreated) {
    return <UnverifiedOverviewView />;
  }

  if (walletBalance.isLoading) {
    return (
      <div className='flex items-center justify-center' style={{ minHeight: '60vh' }}>
        <ProgressCircle ariaLabel={loadingLabel} size='Large' variant='Indeterminate' />
      </div>
    );
  }

  if (walletBalance.isError || !walletBalance.data) {
    return <LoadError onReload={retryBalance} />;
  }

  return (
    <ActiveOverviewView
      balanceData={walletBalance.data}
      showNewTransactionLinks={isTransactionsFlagReady && showNewTransactionLinks}
      walletTarget={walletTarget}
    />
  );
};

export default FinanceOverviewPage;
