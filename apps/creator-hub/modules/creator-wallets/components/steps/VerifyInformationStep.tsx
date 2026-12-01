import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { List, ProgressCircle } from '@rbx/foundation-ui';
import { useLocalization, useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import LoadError from '@modules/miscellaneous/error/LoadError';
import TranslationNamespace from '@modules/miscellaneous/localization/enums/TranslationNamespace';
import { getAccountSettingsUrl } from '@modules/miscellaneous/urls/www';
import {
  creatorWalletsKeys,
  useOnboardingRequirements,
  useSanctionsScreening,
} from '../../hooks/useCreatorWalletsApi';
import { useEmailVerification } from '../../hooks/useEmailVerification';
import { useOnboardingAttemptTelemetry } from '../../hooks/useOnboardingTelemetry';
import { usePersonaScreeningTelemetry } from '../../hooks/usePersonaScreeningTelemetry';
import {
  BirthdateRequirementStatus,
  CreatorWalletSanctionsScreeningStatus,
  isBirthdateEligible,
  isSanctionsScreeningClear,
} from '../../types/creatorWalletsApi';
import { logWalletBlockerViewed, logWalletSupportLinkClick } from '../../utils/walletTelemetry';
import ListItemVerify, { type ListItemVerifyStatus } from '../ListItemVerify';
import OnboardingOutcomeStep from './OnboardingOutcomeStep';
import OnboardingStepLayout from './OnboardingStepLayout';
import SanctionsScreeningRow from './SanctionsScreeningRow';

interface VerifyInformationStepProps {
  onBack: () => void;
  onContinue: () => void;
  onCancel: () => void;
}

const BirthdateFormatOptions: Intl.DateTimeFormatOptions = {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
};

const openAccountSettings = () => {
  window.open(getAccountSettingsUrl(), '_blank', 'noopener,noreferrer');
};

const getBirthdateRowStatus = (
  status: BirthdateRequirementStatus | undefined,
): ListItemVerifyStatus => {
  if (status === BirthdateRequirementStatus.Under18) {
    return 'error';
  }
  return isBirthdateEligible(status) ? 'complete' : 'incomplete';
};

const VerifyInformationStep = ({ onBack, onContinue, onCancel }: VerifyInformationStepProps) => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const { locale } = useLocalization();
  // Creators edit their birth date and email on roblox.com in another tab.
  const requirementsQuery = useOnboardingRequirements({ refetchOnWindowFocus: 'always' });
  const emailVerification = useEmailVerification();
  // Review can clear a blocked creator while the denial screen, which has no row polling the screening, is shown.
  const sanctionsScreeningQuery = useSanctionsScreening({ refetchOnWindowFocus: 'always' });
  const queryClient = useQueryClient();
  const trackAttempt = useOnboardingAttemptTelemetry();
  // The row is swapped for a load error while the step reloads, so the visit's Persona tries are counted here.
  const personaTelemetry = usePersonaScreeningTelemetry('basic_information');
  const screeningStatus = sanctionsScreeningQuery.data?.sanctionsScreening?.status;
  const requirementsScreeningStatus =
    requirementsQuery.data?.requirements?.sanctionsScreening?.status;
  // The denial screen replaces the row, so the step logs the status the row's flow would have.
  useEffect(() => {
    personaTelemetry.screeningStatusChanged(screeningStatus);
  }, [personaTelemetry, screeningStatus]);
  const isRequirementsLoaded = requirementsQuery.isSuccess;
  // Resume reads the requirements' copy of the screening, so it is refreshed whenever the polled status moves on.
  useEffect(() => {
    if (
      isRequirementsLoaded &&
      screeningStatus !== undefined &&
      screeningStatus !== requirementsScreeningStatus
    ) {
      queryClient
        .invalidateQueries({ queryKey: creatorWalletsKeys.onboardingRequirements() })
        .catch(() => undefined);
    }
  }, [isRequirementsLoaded, queryClient, requirementsScreeningStatus, screeningStatus]);
  const copy = useMemo(
    () => ({
      title: tPendingTranslation(
        'Basic information',
        'Heading of the Roblox Wallet setup step that checks the creator’s account details.',
        translationKey('Heading.WalletBasicInformation', TranslationNamespace.Wallet),
      ),
      description: tPendingTranslation(
        'To continue, make sure your information is correct.',
        'Introduces the account details checked during Roblox Wallet setup.',
        translationKey('Description.WalletBasicInformation', TranslationNamespace.Wallet),
      ),
      loading: tPendingTranslation(
        'Loading basic information',
        'Accessible label while the creator’s account details load during Roblox Wallet setup.',
        translationKey('Label.BasicInformationLoading', TranslationNamespace.Wallet),
      ),
      add: tPendingTranslation(
        'Add',
        'Button that adds a missing account detail during Roblox Wallet setup.',
        translationKey('Action.AddBasicInformation', TranslationNamespace.Wallet),
      ),
      edit: tPendingTranslation(
        'Edit',
        'Button that changes an account detail during Roblox Wallet setup.',
        translationKey('Action.EditBasicInformation', TranslationNamespace.Wallet),
      ),
      statusLabels: {
        complete: tPendingTranslation(
          'Complete',
          'Accessible label for an account detail that is ready for Roblox Wallet setup.',
          translationKey('Label.BasicInformationComplete', TranslationNamespace.Wallet),
        ),
        incomplete: tPendingTranslation(
          'Not added',
          'Accessible label for an account detail that is missing for Roblox Wallet setup.',
          translationKey('Label.BasicInformationIncomplete', TranslationNamespace.Wallet),
        ),
        pending: tPendingTranslation(
          'Verifying',
          'Accessible label for an account detail that is being verified for Roblox Wallet setup.',
          translationKey('Label.BasicInformationVerifying', TranslationNamespace.Wallet),
        ),
        error: tPendingTranslation(
          'Needs attention',
          'Accessible label for an account detail that blocks Roblox Wallet setup.',
          translationKey('Label.BasicInformationNeedsAttention', TranslationNamespace.Wallet),
        ),
      } satisfies Record<ListItemVerifyStatus, string>,
      birthdateTitle: tPendingTranslation(
        'Date of birth',
        'Title of the birth date row during Roblox Wallet setup.',
        translationKey('Label.WalletDateOfBirth', TranslationNamespace.Wallet),
      ),
      birthdateDescription: tPendingTranslation(
        "Roblox Wallet is currently available to creators 18 and up. Make sure the date of birth listed here matches the one on your government ID, as we'll verify it as part of the setup process later.",
        'Explains the Roblox Wallet minimum age on the birth date row and asks the creator to check that it matches their government ID.',
        translationKey('Description.WalletDateOfBirthGovernmentId', TranslationNamespace.Wallet),
      ),
      under18: tPendingTranslation(
        'You must be 18 or older to set up a Roblox Wallet. Update your date of birth if it is incorrect.',
        'Error shown when the birth date on the creator’s account is under 18.',
        translationKey('Error.WalletBirthdateUnder18', TranslationNamespace.Wallet),
      ),
      emailTitle: tPendingTranslation(
        'Verified email',
        'Title of the verified email row during Roblox Wallet setup.',
        translationKey('Label.WalletVerifiedEmail', TranslationNamespace.Wallet),
      ),
      emailDescription: tPendingTranslation(
        'We’ll use this to reach you about important updates related to earnings and transactions.',
        'Explains why Roblox Wallet needs a verified email.',
        translationKey('Description.WalletVerifiedEmail', TranslationNamespace.Wallet),
      ),
    }),
    [tPendingTranslation],
  );
  const { verify, retry } = emailVerification;
  const handleAddEmail = useCallback(() => {
    verify()
      .then((isVerified) => {
        if (isVerified === false) {
          openAccountSettings();
        }
      })
      .catch(() => undefined);
  }, [verify]);
  const retryRequirements = useCallback(() => {
    retry();
  }, [retry]);

  const requirements = requirementsQuery.data?.requirements;
  const birthdateStatus = requirements?.birthdateStatus;
  const isBirthdateReady = isBirthdateEligible(birthdateStatus);
  const birthdateRowStatus = getBirthdateRowStatus(birthdateStatus);
  const isBirthdateBlocked = birthdateRowStatus === 'error';
  const wasBirthdateBlockedRef = useRef(false);
  useEffect(() => {
    if (isBirthdateBlocked && !wasBirthdateBlockedRef.current) {
      trackAttempt(logWalletBlockerViewed, { reason: 'birthdate_ineligible' });
    }
    wasBirthdateBlockedRef.current = isBirthdateBlocked;
  }, [isBirthdateBlocked, trackAttempt]);
  const isBirthdateMissing = birthdateRowStatus === 'incomplete';
  const formattedBirthdate =
    !isBirthdateMissing && requirements?.birthdate
      ? new Intl.DateTimeFormat(locale ?? undefined, BirthdateFormatOptions).format(
          new Date(requirements.birthdate),
        )
      : undefined;
  const { isEmailVerified } = emailVerification;
  const isLegalNameReady = isSanctionsScreeningClear(
    sanctionsScreeningQuery.data?.sanctionsScreening,
  );
  const canContinue = isBirthdateReady && isEmailVerified && isLegalNameReady;
  // Falls back to the requirements' copy so a returning blocked creator does not see the rows first.
  const isScreeningBlocked =
    (screeningStatus ?? requirementsScreeningStatus) ===
    CreatorWalletSanctionsScreeningStatus.Blocked;
  const wasScreeningBlockedRef = useRef(false);
  useEffect(() => {
    if (isScreeningBlocked && !wasScreeningBlockedRef.current) {
      trackAttempt(logWalletBlockerViewed, { reason: 'sanctions_screening_blocked' });
    }
    wasScreeningBlockedRef.current = isScreeningBlocked;
  }, [isScreeningBlocked, trackAttempt]);
  const handleContactSupport = useCallback(() => {
    trackAttempt(logWalletSupportLinkClick, {
      entryPoint: 'basic_information_sanctions_blocked',
      link: 'contact_support',
    });
  }, [trackAttempt]);

  const renderContent = () => {
    if (requirementsQuery.isLoading) {
      return (
        <div className='flex justify-center padding-xlarge'>
          <ProgressCircle ariaLabel={copy.loading} size='Large' variant='Indeterminate' />
        </div>
      );
    }
    if (requirementsQuery.isError || emailVerification.isError) {
      return <LoadError onReload={retryRequirements} />;
    }
    return (
      <div className='flex flex-col gap-small'>
        <List className='radius-large stroke-standard stroke-default padding-y-small margin-none'>
          <ListItemVerify
            title={copy.birthdateTitle}
            description={copy.birthdateDescription}
            metadata={formattedBirthdate}
            status={birthdateRowStatus}
            statusLabel={copy.statusLabels[birthdateRowStatus]}
            actionLabel={isBirthdateMissing ? copy.add : copy.edit}
            isActionEmphasized={isBirthdateMissing}
            actionHref={getAccountSettingsUrl()}
            hasDivider
          />
          <ListItemVerify
            title={copy.emailTitle}
            description={copy.emailDescription}
            status={isEmailVerified ? 'complete' : 'incomplete'}
            statusLabel={copy.statusLabels[isEmailVerified ? 'complete' : 'incomplete']}
            actionLabel={isEmailVerified ? copy.edit : copy.add}
            isActionEmphasized={!isEmailVerified}
            actionHref={isEmailVerified ? getAccountSettingsUrl() : undefined}
            onAction={handleAddEmail}
            isActionDisabled={!isEmailVerified && !isBirthdateReady}
            isActionLoading={emailVerification.isLoading}
            hasDivider
          />
          <SanctionsScreeningRow
            statusLabels={copy.statusLabels}
            isActionDisabled={!isBirthdateReady || !isEmailVerified}
            telemetry={personaTelemetry}
          />
        </List>
        {isBirthdateBlocked && (
          <p role='alert' className='text-body-small content-system-alert margin-none'>
            {copy.under18}
          </p>
        )}
      </div>
    );
  };

  if (isScreeningBlocked) {
    return <OnboardingOutcomeStep outcome='rejected' onAction={handleContactSupport} />;
  }
  return (
    <OnboardingStepLayout
      title={copy.title}
      description={copy.description}
      onBack={onBack}
      onContinue={onContinue}
      onCancel={onCancel}
      isContinueDisabled={!canContinue}>
      {renderContent()}
    </OnboardingStepLayout>
  );
};

export default VerifyInformationStep;
