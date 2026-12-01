import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import {
  enableIpFamilyInventoryTab,
  enableIpFamilyLicensesTab,
} from '@generated/flags/contentLicensing';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import IpFamilyDetailsLegacyView from './IpFamilyDetailsLegacyView';
import IpFamilyDetailsTabbedView from './IpFamilyDetailsTabbedView';

const IpFamilyDetailsContainer = () => {
  const { ready: isInventoryTabReady, value: inventoryTabValue } = useFlag(
    enableIpFamilyInventoryTab,
  );
  const { ready: isLicensesTabReady, value: licensesTabValue } = useFlag(enableIpFamilyLicensesTab);
  const isInventoryTabEnabled = inventoryTabValue ?? false;
  const isLicensesTabEnabled = licensesTabValue ?? false;

  // Wait for both flags to resolve so tabbed users don't flash the legacy view and remount.
  // Show a spinner in the meantime so the page isn't blank.
  if (!isInventoryTabReady || !isLicensesTabReady) {
    return <CircularProgress />;
  }

  // TODO: Once both flags are fully enabled, delete IpFamilyDetailsLegacyView, its tests, and this flag switch.
  if (isInventoryTabEnabled || isLicensesTabEnabled) {
    return (
      <IpFamilyDetailsTabbedView
        isInventoryTabEnabled={isInventoryTabEnabled}
        isLicensesTabEnabled={isLicensesTabEnabled}
      />
    );
  }

  return <IpFamilyDetailsLegacyView />;
};

export default withTranslation(IpFamilyDetailsContainer, [
  TranslationNamespace.Navigation,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.RightsPortal,
]);
