import {
  areOnboardingRequirementsMet,
  hasAcceptedOnboardingTerms,
  KycPrerequisite,
} from '../types/creatorWalletsApi';
import type {
  OnboardingDraft,
  OnboardingRequirements,
  OnboardingStatus,
} from '../types/creatorWalletsApi';

export type OnboardingStep =
  | 'accountType'
  | 'preparation'
  | 'verifyInformation'
  | 'termsAndConditions'
  | 'kyc';

export const OnboardingStepOrder: readonly OnboardingStep[] = [
  'accountType',
  'preparation',
  'verifyInformation',
  'termsAndConditions',
  'kyc',
];

export function getPreviousOnboardingStep(step: OnboardingStep): OnboardingStep | null {
  const index = OnboardingStepOrder.indexOf(step);
  return index > 0 ? OnboardingStepOrder[index - 1] : null;
}

export function getNextOnboardingStep(step: OnboardingStep): OnboardingStep | null {
  const index = OnboardingStepOrder.indexOf(step);
  return index < OnboardingStepOrder.length - 1 ? OnboardingStepOrder[index + 1] : null;
}

interface ResumeStepInput {
  status: OnboardingStatus | null;
  draft: OnboardingDraft | undefined;
  /** Omitted while the requirements query has not resolved. */
  requirements: OnboardingRequirements | undefined;
}

/**
 * The first step the creator has not finished. Preparation is informational,
 * so a resumed draft skips it. The KYC gate re-checks the requirements and the
 * terms on every call, so a draft with accepted terms still resumes at
 * VerifyInformation until the requirements, including a clear sanctions
 * screening, are met.
 */
export function getResumeOnboardingStep({
  status,
  draft,
  requirements,
}: ResumeStepInput): OnboardingStep {
  if (status === 'accountOnboardingInitiated') {
    return 'kyc';
  }
  if (!draft) {
    return 'accountType';
  }
  if (!areOnboardingRequirementsMet(requirements)) {
    return 'verifyInformation';
  }
  if (!hasAcceptedOnboardingTerms(draft)) {
    return 'termsAndConditions';
  }
  return 'kyc';
}

/** `landing` means onboarding cannot continue from any step, e.g. for a group wallet. */
export type PrerequisiteDestination = OnboardingStep | 'landing';

const DestinationByPrerequisite: Record<KycPrerequisite, PrerequisiteDestination> = {
  [KycPrerequisite.Invalid]: 'landing',
  [KycPrerequisite.GroupWallet]: 'landing',
  [KycPrerequisite.AccountType]: 'accountType',
  [KycPrerequisite.Age]: 'verifyInformation',
  [KycPrerequisite.Email]: 'verifyInformation',
  [KycPrerequisite.Terms]: 'termsAndConditions',
  [KycPrerequisite.SanctionsScreening]: 'verifyInformation',
};

const getDestinationRank = (destination: PrerequisiteDestination) =>
  destination === 'landing' ? -1 : OnboardingStepOrder.indexOf(destination);

/** Routes a rejected KYC initialization to the earliest step that has an unmet prerequisite. */
export function getDestinationForUnmetPrerequisites(
  prerequisites: readonly KycPrerequisite[],
): PrerequisiteDestination {
  return prerequisites
    .map((prerequisite) => DestinationByPrerequisite[prerequisite])
    .reduce<PrerequisiteDestination>(
      (earliest, destination) =>
        getDestinationRank(destination) < getDestinationRank(earliest) ? destination : earliest,
      'kyc',
    );
}
