import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { withTranslation } from '@rbx/intl';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { RobloxWalletRoute } from '../consts/robloxWalletRoutes';
import { useInitializeKycRfiEmbedding, useOnboardingState } from '../hooks/useCreatorWalletsApi';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import { getOnboardingStatus } from '../types/creatorWalletsApi';
import type { TranslationDescriptor } from '../types/walletTranslation';
import { WithAirwallexDisclosure } from './AirwallexDisclosure';
import AirwallexOnboardingEmbed from './AirwallexOnboardingEmbed';
import OnboardingPendingScreen from './OnboardingPendingScreen';

const Copy: Record<string, TranslationDescriptor> = {
  Loading: {
    source: 'Loading additional verification',
    key: 'Label.RfiLoading',
    description: 'Accessible label while additional wallet verification loads.',
  },
  NoActionBody: {
    source: 'You have no outstanding actions required.',
    key: 'Description.NoRfiNeeded',
    description: 'Message shown when there is no open wallet information request.',
  },
  Back: {
    source: 'Back to wallet setup',
    key: 'Action.BackToWalletSetup',
    description: 'Button that returns to wallet setup.',
  },
};

interface RfiStatusProps {
  onBack: () => void;
}

const RfiNoAction = ({ onBack }: RfiStatusProps) => {
  const { translateDescriptor } = useWalletTranslation();
  return (
    <div className='flex width-full justify-center'>
      <div className='flex width-full max-width-[536px] flex-col items-center padding-top-[160px]'>
        <span className='text-body-medium content-emphasis'>
          {translateDescriptor(Copy.NoActionBody)}
        </span>
        <Button variant='Standard' size='Large' className='margin-top-large' onClick={onBack}>
          {translateDescriptor(Copy.Back)}
        </Button>
      </div>
    </div>
  );
};

const WalletRfiExperience = () => {
  const router = useRouter();
  const { ready, translateDescriptor } = useWalletTranslation();
  const onboardingState = useOnboardingState(undefined, { staleTime: 0 });
  const { mutateAsync: initializeKycRfiEmbedding } = useInitializeKycRfiEmbedding();
  const [result, setResult] = useState<'form' | 'complete' | 'noAction'>('form');
  const status = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const isStateResolved = !onboardingState.isLoading && !onboardingState.isFetching;
  const initializeRfi = useCallback(
    (codeChallenge: string) => initializeKycRfiEmbedding({ codeChallenge }),
    [initializeKycRfiEmbedding],
  );
  const retry = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const goBack = useCallback(() => {
    window.location.assign(RobloxWalletRoute);
  }, []);
  const finishReview = useCallback(() => {
    window.location.assign('/dashboard/finance/overview');
  }, []);
  const showComplete = useCallback(() => setResult('complete'), []);
  const showNoAction = useCallback(() => setResult('noAction'), []);

  useEffect(() => {
    if (
      !ready ||
      result !== 'form' ||
      !isStateResolved ||
      onboardingState.isError ||
      status === 'requestedForInformation'
    ) {
      return;
    }
    router.push('/dashboard/finance/overview').catch(() => undefined);
  }, [isStateResolved, onboardingState.isError, ready, result, router, status]);

  if (!ready || !isStateResolved) {
    return (
      <div
        className='flex items-center justify-center'
        style={{ minHeight: '60vh', width: '100%' }}>
        <ProgressCircle
          ariaLabel={translateDescriptor(Copy.Loading)}
          size='Large'
          variant='Indeterminate'
        />
      </div>
    );
  }
  if (onboardingState.isError) {
    return <LoadError onReload={retry} />;
  }
  if (result === 'complete') {
    return (
      <OnboardingPendingScreen
        email={onboardingState.data?.onboardingState?.primaryContactEmail}
        onDone={finishReview}
      />
    );
  }
  if (result === 'noAction') {
    return <RfiNoAction onBack={goBack} />;
  }
  if (status !== 'requestedForInformation') {
    return (
      <div
        className='flex items-center justify-center'
        style={{ minHeight: '60vh', width: '100%' }}>
        <ProgressCircle
          ariaLabel={translateDescriptor(Copy.Loading)}
          size='Large'
          variant='Indeterminate'
        />
      </div>
    );
  }
  return (
    <AirwallexOnboardingEmbed
      id='wallet-rfi'
      mode='kycRfi'
      initializeEmbedding={initializeRfi}
      onSuccess={showComplete}
      onCancel={goBack}
      onNoActionRequired={showNoAction}
    />
  );
};

const WalletRfiPage = () => (
  <WithAirwallexDisclosure>
    <WalletRfiExperience />
  </WithAirwallexDisclosure>
);

export default withTranslation(WalletRfiPage, [TranslationNamespace.Wallet]);
