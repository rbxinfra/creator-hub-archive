import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { ProgressCircle } from '@rbx/foundation-ui';
import { withTranslation } from '@rbx/intl';
import PageLoading from '@modules/miscellaneous/components/PageLoading';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';
import { FinanceOverviewRoute, RobloxWalletRfiRoute } from '../consts/robloxWalletRoutes';
import {
  creatorWalletsKeys,
  useInitializeKycEmbedding,
  useOnboardingState,
  useSanctionsScreening,
} from '../hooks/useCreatorWalletsApi';
import { useIdentityRfiAnnouncement } from '../hooks/useIdentityRfiAnnouncement';
import {
  useOnboardingAttemptTelemetry,
  useOnboardingTelemetry,
} from '../hooks/useOnboardingTelemetry';
import { useRecentWalletSubmission } from '../hooks/useRecentWalletSubmission';
import {
  getAnnouncedOutcome,
  useWalletStatusAnnouncement,
} from '../hooks/useWalletStatusAnnouncement';
import { useWalletTelemetry } from '../hooks/useWalletTelemetry';
import { useWalletTranslation } from '../hooks/useWalletTranslation';
import {
  AgeGroup,
  getOnboardingStatus,
  isIdentityRfiActionRequired,
  isWalletAccountOpen,
  KycPrerequisite,
} from '../types/creatorWalletsApi';
import type { OnboardingStatus } from '../types/creatorWalletsApi';
import type { TranslationDescriptor } from '../types/walletTranslation';
import { getUnmetKycPrerequisites } from '../utils/creatorWalletsApiClient';
import {
  canRequestIdentityInformation,
  getLandingAction,
  type LandingAction,
} from '../utils/onboardingLanding';
import {
  getDestinationForUnmetPrerequisites,
  getResumeOnboardingStep,
  type OnboardingStep,
} from '../utils/onboardingSteps';
import {
  logWalletBlockerViewed,
  logWalletLandingCtaClick,
  logWalletStatusAnnouncementDismissed,
  logWalletStatusAnnouncementViewed,
  logWalletSupportLinkClick,
} from '../utils/walletTelemetry';
import { WithAirwallexDisclosure } from './AirwallexDisclosure';
import AirwallexOnboardingEmbed from './AirwallexOnboardingEmbed';
import OnboardingLandingPage, { type AgeGroup as LandingAgeGroup } from './OnboardingLandingPage';
import AccountTypeStep from './steps/AccountTypeStep';
import OnboardingOutcomeStep, { type OnboardingOutcome } from './steps/OnboardingOutcomeStep';
import PreparationStep from './steps/PreparationStep';
import TermsAndConditionsStep from './steps/TermsAndConditionsStep';
import VerifyInformationStep from './steps/VerifyInformationStep';
import { useWalletPageTitle } from './WalletOnboardingTitle';

const Copy: Record<string, TranslationDescriptor> = {
  Loading: {
    source: 'Loading wallet setup',
    key: 'Label.WalletOnboardingLoading',
    description: 'Accessible label while wallet onboarding loads.',
  },
  GetStarted: {
    source: 'Get started',
    key: 'Action.GetStartedWalletSetup',
    description: 'Button that starts or resumes Roblox Wallet setup.',
  },
  AddInfo: {
    source: 'Add information',
    key: 'Action.AddWalletInformation',
    description: 'Button that opens a request for additional information.',
  },
  UnderReview: {
    source: 'Under review',
    key: 'Action.UnderReview',
    description: 'Wallet setup status badge shown while an application is under review.',
  },
  ComingSoon: {
    source: 'Coming soon',
    key: 'Action.WalletSetupComingSoon',
    description:
      'Wallet setup status badge shown when the creator is not eligible for Roblox Wallet yet.',
  },
  GoToWallet: {
    source: 'Go to wallet',
    key: 'Action.GoToWallet',
    description:
      'Button on the Roblox Wallet landing page that opens the finance overview for creators who already have a wallet.',
  },
  TryAgain: {
    source: 'Try again',
    key: 'Action.RetryWalletOnboardingStatus',
    description:
      'Button on the Roblox Wallet landing page that reloads the wallet setup status after it could not be determined.',
  },
};

const LandingActionCopy: Record<LandingAction, TranslationDescriptor> = {
  start: Copy.GetStarted,
  continue: Copy.GetStarted,
  rejected: Copy.GetStarted,
  rfi: Copy.AddInfo,
  identityRfi: Copy.AddInfo,
  review: Copy.UnderReview,
  ineligible: Copy.ComingSoon,
  wallet: Copy.GoToWallet,
  unknown: Copy.TryAgain,
};

type View = { type: 'landing' } | { type: 'step'; step: OnboardingStep } | { type: 'outcome' };

const LandingView: View = { type: 'landing' };

const getLandingAgeGroup = (ageGroup: AgeGroup | undefined): LandingAgeGroup => {
  if (ageGroup === AgeGroup.Minor) {
    return 'minor';
  }
  if (ageGroup === AgeGroup.Child) {
    return 'child';
  }
  return 'adult';
};

const getOutcome = (status: OnboardingStatus | null): OnboardingOutcome => {
  if (status === 'requestedForInformation') {
    return 'requestedForInformation';
  }
  if (isWalletAccountOpen(status)) {
    return 'walletOpen';
  }
  if (status === 'rejected') {
    return 'rejected';
  }
  return 'submitted';
};

const WalletOnboardingExperience = () => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const group = useCurrentGroup();
  const { ready, translateDescriptor } = useWalletTranslation();
  const onboardingState = useOnboardingState(undefined, { staleTime: 0, enabled: !group });
  const { mutateAsync: initializeKycEmbedding } = useInitializeKycEmbedding();
  const [view, setView] = useState<View>(LandingView);
  const serverStatus = onboardingState.data?.onboardingState
    ? getOnboardingStatus(onboardingState.data.onboardingState)
    : null;
  const { status, recordSubmission } = useRecentWalletSubmission(
    serverStatus,
    onboardingState.dataUpdatedAt,
  );
  const draft = onboardingState.data?.onboardingDraft;
  const hasApplicationInProgress = draft !== undefined || status === 'accountOnboardingInitiated';
  const eligible = onboardingState.data?.eligibility?.eligible;
  const isIneligible = onboardingState.data?.eligibility?.ineligible !== undefined;
  const canHaveIdentityRfi = canRequestIdentityInformation(status);
  const sanctionsScreening = useSanctionsScreening({ enabled: canHaveIdentityRfi });
  const hasIdentityRfi = isIdentityRfiActionRequired(sanctionsScreening.data?.sanctionsScreening);
  // A failed fetch must not fall through to a stale or default call to action.
  const action = onboardingState.isError
    ? 'unknown'
    : getLandingAction(status, isIneligible, hasIdentityRfi);
  // The cached state restored from localStorage can predate an acknowledgement made elsewhere, and
  // an announcement stays up for the visit once shown, so only state fetched since mount decides it.
  // Restoring counts as a fetch but keeps the stored update time, so compare that to the mount time.
  const [mountedAt] = useState(Date.now);
  const isStateFresh =
    !group && !onboardingState.isError && onboardingState.dataUpdatedAt >= mountedAt;
  // A screening cached before the current status, such as one from the identity step, can predate
  // the request, so only one fetched since the status last changed decides it. A failed refetch
  // keeps the data it already fetched.
  const [screeningBasis, setScreeningBasis] = useState({ status, since: 0 });
  if (screeningBasis.status !== status) {
    setScreeningBasis({ status, since: onboardingState.dataUpdatedAt });
  }
  const isScreeningFresh =
    sanctionsScreening.data !== undefined &&
    sanctionsScreening.dataUpdatedAt >= Math.max(mountedAt, screeningBasis.since);
  const refetchedForStatusRef = useRef<number | null>(null);
  const { isFetching: isScreeningFetching, refetch: refetchScreening } = sanctionsScreening;
  useEffect(() => {
    if (
      canHaveIdentityRfi &&
      sanctionsScreening.data !== undefined &&
      !isScreeningFresh &&
      !isScreeningFetching &&
      refetchedForStatusRef.current !== screeningBasis.since
    ) {
      refetchedForStatusRef.current = screeningBasis.since;
      refetchScreening().catch(() => undefined);
    }
  }, [
    canHaveIdentityRfi,
    isScreeningFetching,
    isScreeningFresh,
    refetchScreening,
    sanctionsScreening.data,
    screeningBasis.since,
  ]);
  const isScreeningLoading =
    canHaveIdentityRfi &&
    !isScreeningFresh &&
    (sanctionsScreening.isPending || sanctionsScreening.isFetching);
  // `null` while the request is unknown: the state or screening is still loading or failed to load.
  const identityRfiState = !isStateFresh
    ? null
    : !canHaveIdentityRfi
      ? false
      : isScreeningFresh
        ? hasIdentityRfi
        : null;
  const isIdentityRfiAnnounced = useIdentityRfiAnnouncement(identityRfiState);
  // An open legal name request comes before any other status, so the status waits until one is ruled out.
  const announcement = useWalletStatusAnnouncement(
    identityRfiState === false ? getAnnouncedOutcome(status) : null,
    onboardingState.data?.acknowledgedStatus,
  );
  const outcome = isIdentityRfiAnnounced
    ? 'requestedForInformation'
    : view.type === 'outcome'
      ? getOutcome(status)
      : announcement;
  const shownAnnouncement = isIdentityRfiAnnounced
    ? 'identityRfi'
    : outcome !== null && outcome === announcement
      ? outcome
      : null;
  // The personal view and status can outlive a switch to a group, so a group always gets the plain title.
  useWalletPageTitle(
    group
      ? 'wallet'
      : outcome !== null && outcome !== 'submitted'
        ? 'apply'
        : view.type === 'step'
          ? 'setup'
          : 'wallet',
  );
  const { beginAttempt, markRedirect, markSegmentOutcome, logError } = useOnboardingTelemetry({
    isLoaded:
      !group && ready && (onboardingState.isError || onboardingState.dataUpdatedAt >= mountedAt),
    isError: onboardingState.isError,
    action,
    eligibility: onboardingState.data?.eligibility,
    view,
    outcome: isIdentityRfiAnnounced ? 'identityRfi' : outcome,
  });
  const track = useWalletTelemetry();
  const trackAttempt = useOnboardingAttemptTelemetry();
  // A refetch after a failed load is pending again; it keeps the page and loads only the call to action.
  const isInitialLoad = onboardingState.isPending && onboardingState.errorUpdateCount === 0;
  const isPersonalContentShown =
    !group && ready && !isInitialLoad && onboardingState.dataUpdatedAt >= mountedAt;
  const hasLoggedIneligibleRef = useRef(false);
  const hasLoggedGroupRef = useRef(false);
  const loggedAnnouncementRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      isPersonalContentShown &&
      action === 'ineligible' &&
      view.type === 'landing' &&
      outcome === null &&
      !hasLoggedIneligibleRef.current
    ) {
      hasLoggedIneligibleRef.current = true;
      trackAttempt(logWalletBlockerViewed, { reason: 'ineligible' });
    }
  }, [action, isPersonalContentShown, outcome, trackAttempt, view.type]);
  useEffect(() => {
    if (group && ready && !hasLoggedGroupRef.current) {
      hasLoggedGroupRef.current = true;
      trackAttempt(logWalletBlockerViewed, { reason: 'group_wallet' });
    }
  }, [group, ready, trackAttempt]);
  useEffect(() => {
    if (
      isPersonalContentShown &&
      shownAnnouncement !== null &&
      shownAnnouncement !== loggedAnnouncementRef.current
    ) {
      loggedAnnouncementRef.current = shownAnnouncement;
      track(logWalletStatusAnnouncementViewed, { outcome: shownAnnouncement });
    }
  }, [isPersonalContentShown, shownAnnouncement, track]);
  const handleLandingCtaClick = useCallback(
    () => trackAttempt(logWalletLandingCtaClick, { action }),
    [action, trackAttempt],
  );

  const showStep = useCallback(
    (step: OnboardingStep) => setView({ type: 'step', step }),
    [setView],
  );
  const showLanding = useCallback(() => setView(LandingView), [setView]);
  const goTo = useMemo(
    () =>
      ({
        accountType: () => showStep('accountType'),
        preparation: () => showStep('preparation'),
        verifyInformation: () => showStep('verifyInformation'),
        termsAndConditions: () => showStep('termsAndConditions'),
        kyc: () => showStep('kyc'),
      }) satisfies Record<OnboardingStep, () => void>,
    [showStep],
  );
  const refreshState = useCallback(() => {
    onboardingState.refetch().catch(() => undefined);
  }, [onboardingState]);
  const handleOutcomeAction = useCallback(() => {
    if (outcome === 'rejected') {
      trackAttempt(logWalletSupportLinkClick, {
        entryPoint: 'landing_rejected',
        link: 'contact_support',
      });
    }
    if (shownAnnouncement !== null) {
      track(logWalletStatusAnnouncementDismissed, { outcome: shownAnnouncement });
    }
    // "Application submitted" links back to this route, so switch to the landing page, where the
    // refreshed status shows the application in review.
    if (view.type === 'outcome' && outcome === 'submitted') {
      setView(LandingView);
      refreshState();
    }
  }, [outcome, refreshState, setView, shownAnnouncement, track, trackAttempt, view.type]);
  const openRfi = useCallback(() => {
    // Leaves the onboarding route for the existing RFI experience.
    router.push(RobloxWalletRfiRoute).catch(() => undefined);
  }, [router]);
  const initializeKyc = useCallback(
    async (codeChallenge: string) => {
      try {
        return await initializeKycEmbedding({ codeChallenge });
      } catch (error) {
        const unmetPrerequisites = getUnmetKycPrerequisites(error);
        if (unmetPrerequisites) {
          const destination = getDestinationForUnmetPrerequisites(unmetPrerequisites);
          queryClient
            .invalidateQueries({ queryKey: creatorWalletsKeys.all })
            .catch(() => undefined);
          if (destination === 'landing') {
            trackAttempt(logWalletBlockerViewed, {
              reason: unmetPrerequisites.includes(KycPrerequisite.GroupWallet)
                ? 'group_wallet'
                : 'invalid_prerequisite',
            });
            markSegmentOutcome('blocked');
          } else {
            markRedirect();
          }
          setView(destination === 'landing' ? LandingView : { type: 'step', step: destination });
        } else {
          logError('kyc_initialize');
        }
        throw error;
      }
    },
    [
      initializeKycEmbedding,
      logError,
      markRedirect,
      markSegmentOutcome,
      queryClient,
      setView,
      trackAttempt,
    ],
  );
  const handleKycSuccess = useCallback(() => {
    markSegmentOutcome('completed');
    // Initializing KYC moved a not-started application to initiated after the cached status was read.
    recordSubmission(serverStatus === 'notStarted' ? 'accountOnboardingInitiated' : serverStatus);
    setView({ type: 'outcome' });
    refreshState();
  }, [recordSubmission, serverStatus, markSegmentOutcome, refreshState, setView]);
  const handleStart = useCallback(() => {
    switch (action) {
      case 'start':
      case 'continue':
        beginAttempt(action === 'continue' || draft !== undefined ? 'resume' : 'new');
        showStep(getResumeOnboardingStep({ status, draft }));
        break;
      case 'rfi':
      case 'identityRfi':
        openRfi();
        break;
      case 'review':
      case 'rejected':
      case 'wallet':
      case 'ineligible':
        break;
      case 'unknown':
        refreshState();
        break;
      default: {
        const unhandledAction: never = action;
        throw new Error(`Unhandled wallet landing action: ${String(unhandledAction)}`);
      }
    }
  }, [action, beginAttempt, draft, openRfi, refreshState, showStep, status]);
  const startNewApplication = useCallback(() => {
    if (action === 'start') {
      beginAttempt('new', { forceNew: true });
      showStep('accountType');
    }
  }, [action, beginAttempt, showStep]);

  useEffect(() => {
    if (
      !group &&
      isWalletAccountOpen(status) &&
      view.type === 'step' &&
      announcement === null &&
      !isIdentityRfiAnnounced &&
      !isScreeningLoading
    ) {
      router.replace(FinanceOverviewRoute).catch(() => undefined);
    }
  }, [announcement, group, isScreeningLoading, isIdentityRfiAnnounced, router, status, view.type]);

  // Groups can't open a wallet yet, and the onboarding state below is the user's own wallet.
  if (group) {
    return (
      <OnboardingLandingPage
        key='group'
        isGroupWallet
        onStart={showLanding}
        onStartNewApplication={showLanding}
        primaryActionLabel={translateDescriptor(Copy.ComingSoon)}
        isPrimaryActionStatus
      />
    );
  }

  if (!ready || isInitialLoad) {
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
  if (outcome !== null) {
    return <OnboardingOutcomeStep outcome={outcome} onAction={handleOutcomeAction} />;
  }
  if (view.type === 'step') {
    if (isWalletAccountOpen(status)) {
      return <PageLoading />;
    }
    switch (view.step) {
      case 'accountType':
        return <AccountTypeStep onContinue={goTo.preparation} onCancel={showLanding} />;
      case 'preparation':
        return (
          <PreparationStep
            onBack={goTo.accountType}
            onContinue={goTo.verifyInformation}
            onCancel={showLanding}
          />
        );
      case 'verifyInformation':
        return (
          <VerifyInformationStep
            onBack={goTo.preparation}
            onContinue={goTo.termsAndConditions}
            onCancel={showLanding}
          />
        );
      case 'termsAndConditions':
        return (
          <TermsAndConditionsStep
            onBack={goTo.verifyInformation}
            onContinue={goTo.kyc}
            onCancel={showLanding}
          />
        );
      case 'kyc':
        return (
          <AirwallexOnboardingEmbed
            id='wallet-kyc'
            mode='kyc'
            initializeEmbedding={initializeKyc}
            onSuccess={handleKycSuccess}
            onCancel={showLanding}
          />
        );
      default: {
        const unhandledStep: never = view.step;
        return unhandledStep;
      }
    }
  }

  return (
    <OnboardingLandingPage
      ageGroup={getLandingAgeGroup(eligible?.ageGroup)}
      onStart={handleStart}
      onVerifyId={handleStart}
      primaryActionLabel={translateDescriptor(LandingActionCopy[action])}
      primaryActionDisabled={action === 'rejected'}
      isPrimaryActionStatus={action === 'review' || action === 'ineligible'}
      primaryActionLoading={action === 'unknown' && onboardingState.isFetching}
      onReload={action === 'unknown' ? refreshState : undefined}
      primaryActionHref={action === 'wallet' ? FinanceOverviewRoute : undefined}
      hasWallet={action === 'wallet' || (action === 'identityRfi' && isWalletAccountOpen(status))}
      isIneligible={action === 'ineligible'}
      isRejected={action === 'rejected'}
      isUnderReview={action === 'review'}
      hasApplicationInProgress={
        (action === 'start' || action === 'continue') && hasApplicationInProgress
      }
      hasSavedDraft={action === 'start' && draft !== undefined}
      onStartNewApplication={startNewApplication}
      draftSavedAt={draft?.termsAcceptedTime}
      onPrimaryActionClick={handleLandingCtaClick}
    />
  );
};

const WalletOnboardingPage = () => (
  <WithAirwallexDisclosure>
    <WalletOnboardingExperience />
  </WithAirwallexDisclosure>
);

export default withTranslation(WalletOnboardingPage, [TranslationNamespace.Wallet]);
