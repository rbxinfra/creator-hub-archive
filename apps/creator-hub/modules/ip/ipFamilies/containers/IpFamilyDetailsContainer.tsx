import { useFlag } from '@rbx/flags';
import { withTranslation } from '@rbx/intl';
import { CircularProgress } from '@rbx/ui';
import { enableIpFamilyInventoryTab } from '@generated/flags/contentLicensing';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import IpFamilyDetailsLegacyView from './IpFamilyDetailsLegacyView';
import IpFamilyDetailsTabbedView from './IpFamilyDetailsTabbedView';

const IpFamilyDetailsContainer = () => {
  const { ready: isInventoryTabReady, value: inventoryTabValue } = useFlag(
    enableIpFamilyInventoryTab,
  );
  const isInventoryTabEnabled = inventoryTabValue ?? false;

  // Wait for the flag to resolve so tabbed users don't flash the legacy view and remount.
  // Show a spinner in the meantime so the page isn't blank.
  if (!isInventoryTabReady) {
    return <CircularProgress />;
  }

  // TODO: Once the flag is fully enabled, delete IpFamilyDetailsLegacyView, its tests, and this flag switch.
  if (isInventoryTabEnabled) {
    return <IpFamilyDetailsTabbedView isInventoryTabEnabled={isInventoryTabEnabled} />;
  }

  return <IpFamilyDetailsLegacyView />;
};

export default withTranslation(IpFamilyDetailsContainer, [
  TranslationNamespace.Navigation,
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.RightsPortal,
]);
