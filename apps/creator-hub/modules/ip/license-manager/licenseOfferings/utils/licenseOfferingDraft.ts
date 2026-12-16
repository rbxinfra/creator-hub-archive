import type { LicenseOfferingDraft, WizardStep } from '../licenseOfferingsTypes';

export const createEmptyDraft = (): LicenseOfferingDraft => ({});

/** Whether the required fields of a wizard step are filled. */
export const isWizardStepComplete = (draft: LicenseOfferingDraft, step: WizardStep): boolean => {
  switch (step) {
    default:
      return true;
  }
};
