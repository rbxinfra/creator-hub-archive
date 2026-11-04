import { hasAcceptedOnboardingTerms, KycPrerequisite } from '../types/creatorWalletsApi';
import type { OnboardingDraft, OnboardingStatus } from '../types/creatorWalletsApi';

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
}

/**
 * The step a resumed application opens at. A draft without accepted terms
 * resumes at preparation so the creator reviews it and confirms the basic
 * information themselves, even when the requirements are already met. The KYC
 * gate re-checks the requirements and the terms on every call and routes back
 * to the first unmet step.
 */
export function getResumeOnboardingStep({ status, draft }: ResumeStepInput): OnboardingStep {
  if (status === 'accountOnboardingInitiated') {
    return 'kyc';
  }
  if (!draft) {
    return 'accountType';
  }
  if (hasAcceptedOnboardingTerms(draft)) {
    return 'kyc';
  }
  return 'preparation';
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
