import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, ProgressCircle } from '@rbx/foundation-ui';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { RobloxWalletRoute } from '../consts/robloxWalletRoutes';
import { useInitializeKycRfiEmbedding, useOnboardingState } from '../hooks/useCreatorWalletsApi';
import { useRecentWalletSubmission } from '../hooks/useRecentWalletSubmission';
import {
  type SanctionsScreeningFlowPhase,
  type UseSanctionsScreeningFlowResult,
  useSanctionsScreeningFlow,
} from '../hooks/useSanctionsScreeningFlow';
import { useWalletTelemetry } from '../hooks/useWalletTelemetry';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import {
  getOnboardingStatus,
  isIdentityRfiAvailable,
  isIdentityRfiInReview,
  isIdentityRfiRequired,
} from '../types/creatorWalletsApi';
import type { TranslationDescriptor } from '../types/walletTranslation';
import { logWalletRfiSubmitted, logWalletRfiViewed } from '../utils/walletTelemetry';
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

const RfiLoading = () => {
  const { translateDescriptor } = useWalletTranslation();
  return (
    <div className='flex items-center justify-center' style={{ minHeight: '60vh', width: '100%' }}>
      <ProgressCircle
        ariaLabel={translateDescriptor(Copy.Loading)}
        size='Large'
        variant='Indeterminate'
      />
    </div>
  );
};

// Leaving one of these for idle means the creator closed Persona or the inquiry went stale.
const OpeningPhases: ReadonlySet<SanctionsScreeningFlowPhase> = new Set([
  'starting',
  'launching',
  'open',
]);

interface IdentityRfiProps {
  flow: UseSanctionsScreeningFlowResult;
  onDone: () => void;
}

/**
 * Opens the pending Persona inquiry for a creator whose legal name did not match their verified identity, then shows
 * that their information is being reviewed.
 */
const IdentityRfi = ({ flow, onDone }: IdentityRfiProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const track = useWalletTelemetry();
  const { begin, phase, screening, tryAgain } = flow;
  const isInReview = isIdentityRfiInReview(screening);
  const hasBegunRef = useRef(false);
  const hasLoggedSubmitRef = useRef(false);
  const previousPhaseRef = useRef(phase);

  useEffect(() => {
    if (!hasBegunRef.current && !isInReview) {
      hasBegunRef.current = true;
      track(logWalletRfiViewed, { rfiType: 'persona' });
      begin();
    }
  }, [begin, isInReview, track]);
  useEffect(() => {
    if (phase === 'submitted' && !hasLoggedSubmitRef.current) {
      hasLoggedSubmitRef.current = true;
      track(logWalletRfiSubmitted, { rfiType: 'persona' });
    }
  }, [phase, track]);
  useEffect(() => {
    if (phase === 'idle' && OpeningPhases.has(previousPhaseRef.current)) {
      onDone();
    }
    previousPhaseRef.current = phase;
  }, [onDone, phase]);

  if (phase === 'submitted' || isInReview) {
    return (
      <OnboardingPendingScreen
        title={tPendingTranslation(
          "We're reviewing your information",
          'Heading shown after the creator adds the requested legal name information for Roblox Wallet.',
          translationKey('Heading.IdentityRfiInReview', TranslationNamespace.Wallet),
        )}
        body={tPendingTranslation(
          "Thanks for adding your information. We'll contact you if we need anything else.",
          'Shown after the creator adds the requested legal name information for Roblox Wallet.',
          translationKey('Description.IdentityRfiSubmitted', TranslationNamespace.Wallet),
        )}
        onDone={onDone}
      />
    );
  }
  if (phase === 'error') {
    return (
      <div className='flex width-full justify-center'>
        <div className='flex width-full max-width-[536px] flex-col items-center padding-top-[160px]'>
          <span className='text-body-medium content-emphasis'>
            {tPendingTranslation(
              "We couldn't open identity verification. Please try again.",
              'Shown when the request for legal name information fails to open.',
              translationKey('Error.IdentityRfiLoad', TranslationNamespace.Wallet),
            )}
          </span>
          <Button variant='Standard' size='Large' className='margin-top-large' onClick={tryAgain}>
            {tPendingTranslation(
              'Try again',
              'Button that retries opening the request for legal name information.',
              translationKey('Action.RetryIdentityRfi', TranslationNamespace.Wallet),
            )}
          </Button>
        </div>
      </div>
    );
  }
  return <RfiLoading />;
};

const WalletRfiExperience = () => {
  const { ready } = useWalletTranslation();
  const onboardingState = useOnboardingState(undefined, { staleTime: 0 });
  const { mutateAsync: initializeKycRfiEmbedding } = useInitializeKycRfiEmbedding();
  const [result, setResult] = useState<'form' | 'complete' | 'noAction'>('form');
  const serverStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const { status, recordSubmission } = useRecentWalletSubmission(
    serverStatus,
    onboardingState.dataUpdatedAt,
  );
  const isStateResolved = !onboardingState.isLoading && !onboardingState.isFetching;
  const isAirwallexRfi = status === 'requestedForInformation';
  const identityRfi = useSanctionsScreeningFlow({
    entryPoint: 'identity_rfi',
    enabled: isStateResolved && !onboardingState.isError && !isAirwallexRfi,
  });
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
    window.location.assign(RobloxWalletRoute);
  }, []);
  const track = useWalletTelemetry();
  const showComplete = useCallback(() => {
    track(logWalletRfiSubmitted, { rfiType: 'airwallex' });
    recordSubmission(serverStatus);
    setResult('complete');
  }, [recordSubmission, serverStatus, track]);
  const showNoAction = useCallback(() => setResult('noAction'), []);

  const isFormShown =
    ready && isStateResolved && !onboardingState.isError && result === 'form' && isAirwallexRfi;
  const hasLoggedViewRef = useRef(false);
  useEffect(() => {
    if (isFormShown && !hasLoggedViewRef.current) {
      hasLoggedViewRef.current = true;
      track(logWalletRfiViewed, { rfiType: 'airwallex' });
    }
  }, [isFormShown, track]);

  if (!ready || !isStateResolved) {
    return <RfiLoading />;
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
  if (!isAirwallexRfi) {
    if (identityRfi.isLoading) {
      return <RfiLoading />;
    }
    if (identityRfi.isError && identityRfi.screening === undefined) {
      return <LoadError onReload={identityRfi.retry} />;
    }
    const hasBegunIdentityRfi =
      identityRfi.phase !== 'idle' && isIdentityRfiRequired(identityRfi.screening);
    if (isIdentityRfiAvailable(identityRfi.screening) || hasBegunIdentityRfi) {
      return <IdentityRfi flow={identityRfi} onDone={finishReview} />;
    }
    return <RfiNoAction onBack={goBack} />;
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
