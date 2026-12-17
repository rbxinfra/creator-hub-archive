import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { WizardStep } from '../licenseOfferingsTypes';

/** Translated labels for the license offering wizard. */
const useLicenseOfferingLabels = () => {
  const { translateWithNamespace } = useTranslation();

  return useMemo(() => {
    const steps: Record<WizardStep, string> = {
      details: translateWithNamespace(
        TranslationNamespace.AgreementsManager,
        'Heading.LicenseDetails',
      ),
    };

    return {
      steps,
    };
  }, [translateWithNamespace]);
};

export type LicenseOfferingLabels = ReturnType<typeof useLicenseOfferingLabels>;

export default useLicenseOfferingLabels;
