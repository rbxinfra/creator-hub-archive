import { useCallback, useState } from 'react';
import { useTranslation } from '@rbx/intl';
import { Tab, Tabs } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import EmptyState from '@modules/miscellaneous/components/EmptyState/EmptyState';
import EmptyStateBorder from '@modules/miscellaneous/components/EmptyState/EmptyStateBorder';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import AmDivider from '../../license-manager/components/AmDivider';
import IpFamilyMatchesLibrary from './IpFamilyMatchesLibrary';

const IP_FAMILY_DETAILS_TAB = {
  Matches: 'matches',
  Inventory: 'inventory',
  Licenses: 'licenses',
} as const;

type IpFamilyDetailsTab = (typeof IP_FAMILY_DETAILS_TAB)[keyof typeof IP_FAMILY_DETAILS_TAB];

const IP_FAMILY_DETAILS_TAB_VALUES = new Set<string>(Object.values(IP_FAMILY_DETAILS_TAB));

const isIpFamilyDetailsTab = (value: string): value is IpFamilyDetailsTab =>
  IP_FAMILY_DETAILS_TAB_VALUES.has(value);

interface IpFamilyDetailsTabsProps {
  ipFamilyId: string;
  isInventoryTabEnabled: boolean;
  isLicensesTabEnabled: boolean;
}

const IpFamilyDetailsTabs = ({
  ipFamilyId,
  isInventoryTabEnabled,
  isLicensesTabEnabled,
}: IpFamilyDetailsTabsProps) => {
  const translation = useTranslation();
  const { translateWithNamespace } = translation;
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const [activeTab, setActiveTab] = useState<IpFamilyDetailsTab>(IP_FAMILY_DETAILS_TAB.Matches);

  const isTabEnabled = (tab: IpFamilyDetailsTab) => {
    if (tab === IP_FAMILY_DETAILS_TAB.Inventory) {
      return isInventoryTabEnabled;
    }
    if (tab === IP_FAMILY_DETAILS_TAB.Licenses) {
      return isLicensesTabEnabled;
    }
    return true;
  };
  // Fall back to Matches when the stored tab's flag turns off so the tabs and panel never disagree.
  const selectedTab = isTabEnabled(activeTab) ? activeTab : IP_FAMILY_DETAILS_TAB.Matches;

  const handleTabChange = useCallback((event: unknown, value: string) => {
    if (isIpFamilyDetailsTab(value)) {
      setActiveTab(value);
    }
  }, []);

  return (
    <div className='flex flex-col gap-large'>
      <div className='flex flex-col'>
        <Tabs
          onChange={handleTabChange}
          orientation='horizontal'
          scrollButtons='auto'
          value={selectedTab}
          variant='scrollable'
          capitalize={false}>
          <Tab
            label={tPendingTranslation(
              'Matches Library',
              'Tab label on the IP family details page for the keywords, files, and creations used to find matches of this IP',
              translationKey('Label.MatchesLibrary', TranslationNamespace.RightsPortal),
            )}
            value={IP_FAMILY_DETAILS_TAB.Matches}
          />
          {isInventoryTabEnabled && (
            <Tab
              label={tPendingTranslation(
                'IP Inventory',
                'Tab label on the IP family details page for the assets in this IP family',
                translationKey('Label.IpInventory', TranslationNamespace.RightsPortal),
              )}
              value={IP_FAMILY_DETAILS_TAB.Inventory}
            />
          )}
          {isLicensesTabEnabled && (
            <Tab
              label={translateWithNamespace(
                TranslationNamespace.AgreementsManager,
                'Label.Licenses',
              )}
              value={IP_FAMILY_DETAILS_TAB.Licenses}
            />
          )}
        </Tabs>
        <AmDivider />
      </div>

      {selectedTab === IP_FAMILY_DETAILS_TAB.Matches && (
        <IpFamilyMatchesLibrary ipFamilyId={ipFamilyId} />
      )}
      {selectedTab === IP_FAMILY_DETAILS_TAB.Inventory && (
        <EmptyStateBorder>
          <EmptyState
            title={tPendingTranslation(
              'No assets in this inventory yet',
              'Empty state on the IP Inventory tab of the IP family details page',
              translationKey('Heading.NoIpInventoryAssets', TranslationNamespace.RightsPortal),
            )}
            size='large'
          />
        </EmptyStateBorder>
      )}
      {selectedTab === IP_FAMILY_DETAILS_TAB.Licenses && (
        <EmptyStateBorder>
          <EmptyState
            title={translateWithNamespace(
              TranslationNamespace.AgreementsManager,
              'Heading.NoLicenseListings',
            )}
            size='large'
          />
        </EmptyStateBorder>
      )}
    </div>
  );
};

export default IpFamilyDetailsTabs;
