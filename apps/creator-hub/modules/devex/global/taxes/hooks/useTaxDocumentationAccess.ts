import { useFlag } from '@rbx/flags';
import { isTaxDocumentationEnabled } from '@generated/flags/devex';
import { isTaxDocumentationOpenToDevexEligible } from '@generated/flags/financialPlatform';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import { useGetTaxDevexStatus } from '../../queries/useGetTaxDevexStatus';

export function useTaxDocumentationAccess() {
  const { isFetched: isSettingsFetched, settings } = useSettings();
  const { ready: isTaxDocumentationFlagReady, value: isTaxDocumentationFlagEnabled } =
    useFlag(isTaxDocumentationEnabled);
  const { ready: isEligibilityFlagReady, value: isEligibilityFlagEnabled } = useFlag(
    isTaxDocumentationOpenToDevexEligible,
  );
  // Luobu has no creator-tax service, so tax documentation is unreachable there and the status is
  // never requested. This also keeps the request from firing before the flag resolves.
  const isTaxDocumentationAvailable =
    isTaxDocumentationFlagReady &&
    isTaxDocumentationFlagEnabled &&
    process.env.buildTarget === 'global';
  const { data: taxDevexStatus, isLoading: isTaxDevexStatusLoading } = useGetTaxDevexStatus({
    enabled: isTaxDocumentationAvailable,
  });

  const isLoading =
    !isTaxDocumentationFlagReady ||
    !isEligibilityFlagReady ||
    (isTaxDocumentationAvailable && isEligibilityFlagEnabled && !isSettingsFetched) ||
    isTaxDevexStatusLoading;

  let canAccessTaxDocumentation = false;
  if (isTaxDocumentationAvailable) {
    if (isEligibilityFlagEnabled) {
      canAccessTaxDocumentation =
        settings.isUserEligibleForDevEx || taxDevexStatus?.hasDevexed === true;
    } else {
      canAccessTaxDocumentation = taxDevexStatus?.hasDevexed === true;
    }
  }

  return {
    canAccessTaxDocumentation: isLoading ? false : canAccessTaxDocumentation,
    isLoading,
  };
}
