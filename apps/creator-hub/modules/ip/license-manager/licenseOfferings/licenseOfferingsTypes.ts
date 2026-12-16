/** The wizard steps, in order. */
export const WIZARD_STEPS: readonly WizardStep[] = [];
export type WizardStep = never;

/** The values the wizard steps collect. */
export type LicenseOfferingDraft = Record<string, unknown>;

/** Props every wizard step receives; `onChange` merges the changed fields into the draft. */
export type WizardStepProps = {
  draft: LicenseOfferingDraft;
  onChange: (patch: Partial<LicenseOfferingDraft>) => void;
};
