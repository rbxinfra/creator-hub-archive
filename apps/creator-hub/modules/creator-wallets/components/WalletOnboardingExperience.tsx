import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import { ProgressCircle } from '@rbx/foundation-ui';
import { withTranslation } from '@rbx/intl';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import onboardingFormSchema from '../consts/onboardingFormSchema';
import { useInitializeKycEmbedding, useOnboardingState } from '../hooks/useCreatorWalletsApi';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import {
  AgeGroup,
  getOnboardingStatus,
  isEmailVerificationConfirmed,
} from '../types/creatorWalletsApi';
import type { OnboardingStatus } from '../types/creatorWalletsApi';
import type { TranslationDescriptor } from '../types/formSchema';
import AirwallexOnboardingEmbed from './AirwallexOnboardingEmbed';
import { OnboardingForm } from './OnboardingForm';
import OnboardingLandingPage, { type AgeGroup as LandingAgeGroup } from './OnboardingLandingPage';
import OnboardingPendingScreen from './OnboardingPendingScreen';

const Copy: Record<string, TranslationDescriptor> = {
  Loading: {
    source: 'Loading wallet setup',
    key: 'Label.WalletOnboardingLoading',
    description: 'Accessible label while wallet onboarding loads.',
  },
  SetUp: {
    source: 'Set up wallet',
    key: 'Action.StartWalletOnboarding',
    description: 'Button that starts Roblox Wallet onboarding.',
  },
  Resume: {
    source: 'Resume setup',
    key: 'Action.ResumeWalletSetup',
    description: 'Button that resumes Roblox Wallet onboarding.',
  },
  AddInfo: {
    source: 'Add information',
    key: 'Action.AddWalletInformation',
    description: 'Button that opens a request for additional information.',
  },
  UnderReview: {
    source: 'Under review',
    key: 'Action.UnderReview',
    description: 'Disabled wallet setup button shown while an application is under review.',
  },
};

type LandingAction = 'rfi' | 'review' | 'resume' | 'start';

const LandingActionByStatus: Record<OnboardingStatus, LandingAction> = {
  notStarted: 'start',
  accountOnboardingInitiated: 'resume',
  underReview: 'review',
  requestedForInformation: 'rfi',
  // Account-created users redirect before the landing action is rendered.
  accountCreated: 'start',
  // Rejected applicants may correct their information and restart onboarding.
  rejected: 'start',
};

const getLandingAgeGroup = (ageGroup: AgeGroup | undefined): LandingAgeGroup => {
  if (ageGroup === AgeGroup.Minor) {
    return 'minor';
  }
  if (ageGroup === AgeGroup.Child) {
    return 'child';
  }
  return 'adult';
};

const WalletOnboardingExperience = () => {
  const router = useRouter();
  const { ready, translateDescriptor } = useWalletTranslation();
  const onboardingState = useOnboardingState();
  const { mutateAsync: initializeKycEmbedding } = useInitializeKycEmbedding();
  const [view, setView] = useState<'landing' | 'form' | 'kyc' | 'pending'>('landing');
  const initializeKyc = useCallback(
    (codeChallenge: string) => initializeKycEmbedding({ codeChallenge }),
    [initializeKycEmbedding],
  );
  const refreshState = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const openRfi = useCallback(() => {
    router.push('/dashboard/roblox-cash/rfi').catch(() => undefined);
  }, [router]);
  const openFinanceOverview = useCallback(() => {
    router.push('/dashboard/finance/overview').catch(() => undefined);
  }, [router]);
  const status = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const eligible = onboardingState.data?.eligibility?.eligible;
  const isIneligible = onboardingState.data?.eligibility?.ineligible !== undefined;
  const skipStepKeys = useMemo(() => {
    const skipped: string[] = [];
    if (eligible?.ageGroup === AgeGroup.Adult) {
      skipped.push('ageVerification');
    }
    if (isEmailVerificationConfirmed(eligible?.emailVerificationStatus)) {
      skipped.push('emailVerification');
    }
    if (status === 'accountOnboardingInitiated') {
      return ['getStarted', 'ageVerification', 'emailVerification'];
    }
    return skipped;
  }, [eligible, status]);
  const showLanding = useCallback(() => setView('landing'), []);
  const showForm = useCallback(() => setView('form'), []);
  const handleFormSubmit = useCallback(() => setView('kyc'), []);
  const handleKycSuccess = useCallback(() => {
    setView('pending');
    refreshState();
  }, [refreshState]);
  const handleStart = useCallback(() => {
    if (status === 'requestedForInformation') {
      openRfi();
      return;
    }
    if (status === 'underReview') {
      return;
    }
    showForm();
  }, [openRfi, showForm, status]);

  useEffect(() => {
    if (status === 'accountCreated') {
      router.replace('/dashboard/finance/overview').catch(() => undefined);
    }
  }, [router, status]);

  if (!ready || onboardingState.isLoading) {
    return (
      <div className='flex justify-center padding-xlarge'>
        <ProgressCircle
          ariaLabel={translateDescriptor(Copy.Loading)}
          size='Large'
          variant='Indeterminate'
        />
      </div>
    );
  }
  if (onboardingState.isError) {
    return <LoadError onReload={refreshState} />;
  }
  if (status === 'accountCreated') {
    return <PageLoading />;
  }
  if (view === 'form') {
    return (
      <div className='flex justify-center padding-xlarge'>
        <OnboardingForm
          schema={onboardingFormSchema}
          skipStepKeys={skipStepKeys}
          onSaveAndExit={showLanding}
          onSubmit={handleFormSubmit}
        />
      </div>
    );
  }
  if (view === 'kyc') {
    return (
      <AirwallexOnboardingEmbed
        id='wallet-kyc'
        mode='kyc'
        initializeEmbedding={initializeKyc}
        onSuccess={handleKycSuccess}
        onCancel={showLanding}
      />
    );
  }
  if (view === 'pending') {
    return (
      <OnboardingPendingScreen
        email={onboardingState.data?.onboardingState?.primaryContactEmail}
        onDone={openFinanceOverview}
      />
    );
  }

  const action = status === null ? 'start' : LandingActionByStatus[status];
  const actionCopy =
    action === 'rfi'
      ? Copy.AddInfo
      : action === 'review'
        ? Copy.UnderReview
        : action === 'resume'
          ? Copy.Resume
          : Copy.SetUp;
  return (
    <OnboardingLandingPage
      ageGroup={getLandingAgeGroup(eligible?.ageGroup)}
      isIneligible={isIneligible}
      onStart={handleStart}
      onVerifyId={showForm}
      primaryActionLabel={translateDescriptor(actionCopy)}
      primaryActionDisabled={action === 'review'}
    />
  );
};

export default withTranslation(WalletOnboardingExperience, [TranslationNamespace.Wallet]);
