import type { LicenseDurationBucket } from '../utils/timeLimitedLicense';

export const LICENSE_KINDS = ['ip', 'collab'] as const;
export type LicenseKind = (typeof LICENSE_KINDS)[number];

export const OFFERING_IDS = ['full-game', 'marketplace', 'in-game'] as const;
export type OfferingId = (typeof OFFERING_IDS)[number];

export const OFFERING_KIND: Record<OfferingId, LicenseKind> = {
  'full-game': 'ip',
  marketplace: 'ip',
  'in-game': 'collab',
};

export const FOLLOWUP_IDS = [
  'allow-in-game-sales',
  'allow-marketplace-item-sales',
  'allow-reselling',
] as const;
export type FollowupId = (typeof FOLLOWUP_IDS)[number];

export const OFFERING_FOLLOWUPS: Record<OfferingId, readonly FollowupId[]> = {
  'full-game': ['allow-in-game-sales', 'allow-marketplace-item-sales'],
  marketplace: ['allow-reselling'],
  'in-game': [],
};

/** Collab licenses always include in-game sales. */
export const LOCKED_COLLAB_OFFERING: OfferingId = 'in-game';

export type LicenseDuration = 'perpetual' | LicenseDurationBucket;

export const WIZARD_STEPS = ['details', 'terms'] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

/** The values the wizard steps collect. */
export type LicenseOfferingDraft = {
  name: string;
  description: string;
  licenseKind?: LicenseKind;
  includedOfferings: Record<OfferingId, boolean>;
  includedFollowups: Record<FollowupId, boolean>;
  duration?: LicenseDuration;
};

/** Props every wizard step receives; `onChange` merges the changed fields into the draft. */
export type WizardStepProps = {
  draft: LicenseOfferingDraft;
  onChange: (patch: Partial<LicenseOfferingDraft>) => void;
};
