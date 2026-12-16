import { useMemo } from 'react';
import type { WizardStep } from '../licenseOfferingsTypes';

/** Translated labels for the license offering wizard. */
const useLicenseOfferingLabels = () =>
  useMemo(() => {
    const steps = new Map<WizardStep, string>();

    return {
      steps,
    };
  }, []);

export type LicenseOfferingLabels = ReturnType<typeof useLicenseOfferingLabels>;

export default useLicenseOfferingLabels;
