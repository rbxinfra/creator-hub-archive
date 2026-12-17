export const WIZARD_STEPS = ['details'] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

/** The values the wizard steps collect. */
export type LicenseOfferingDraft = {
  name: string;
  description: string;
};

/** Props every wizard step receives; `onChange` merges the changed fields into the draft. */
export type WizardStepProps = {
  draft: LicenseOfferingDraft;
  onChange: (patch: Partial<LicenseOfferingDraft>) => void;
};
