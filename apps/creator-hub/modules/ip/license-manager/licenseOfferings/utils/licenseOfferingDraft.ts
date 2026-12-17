import { MAX_LICENSE_DESCRIPTION_LENGTH, MAX_LICENSE_NAME_LENGTH } from '../../constants';
import { type LicenseOfferingDraft, type WizardStep, WIZARD_STEPS } from '../licenseOfferingsTypes';

export const createEmptyDraft = (): LicenseOfferingDraft => ({
  name: '',
  description: '',
});

const isFilledWithin = (value: string, maxLength: number): boolean =>
  value.trim() !== '' && value.trim().length <= maxLength;

/** Whether the required fields of a wizard step are filled. */
export const isWizardStepComplete = (draft: LicenseOfferingDraft, step: WizardStep): boolean => {
  switch (step) {
    case 'details':
      return (
        isFilledWithin(draft.name, MAX_LICENSE_NAME_LENGTH) &&
        isFilledWithin(draft.description, MAX_LICENSE_DESCRIPTION_LENGTH)
      );
    default: {
      const unhandled: never = step;
      throw new Error(`Unhandled wizard step: ${String(unhandled)}`);
    }
  }
};

/** Every wizard step is complete. */
export const isDraftComplete = (draft: LicenseOfferingDraft): boolean =>
  WIZARD_STEPS.every((step) => isWizardStepComplete(draft, step));
