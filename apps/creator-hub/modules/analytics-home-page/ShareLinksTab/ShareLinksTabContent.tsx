import type { FunctionComponent, SyntheticEvent } from 'react';
import { useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { withTranslation, useTranslation } from '@rbx/intl';
import { Button, Divider, Tab, Tabs } from '@rbx/ui';
import AffiliateProgramBanner from '@modules/affiliate-program/components/AffiliateProgramBanner';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import AnalyticsTabContentLayout from '@modules/experience-analytics-shared/layout/AnalyticsTabContentLayout';
import { Flex } from '@modules/miscellaneous/components';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import CreatorRewardsShareLinksAnalytics from './CreatorRewardsShareLinksAnalytics';
import MarketplaceAffiliateLinksAnalytics from './MarketplaceAffiliateLinksAnalytics';
import ShareLinksSubTab from './ShareLinksSubTab';

const subTabQueryParamKeys = [
  AnalyticsQueryParams.ShareLinksTab,
  AnalyticsQueryParams.Breakdown,
  AnalyticsQueryParams.RangeType,
  AnalyticsQueryParams.MinTime,
  AnalyticsQueryParams.MaxTime,
  AnalyticsQueryParams.Granularity,
] as const;

const clearedShareLinksSurfaceQueryParams = {
  [AnalyticsQueryParams.Breakdown]: undefined,
  [AnalyticsQueryParams.RangeType]: undefined,
  [AnalyticsQueryParams.MinTime]: undefined,
  [AnalyticsQueryParams.MaxTime]: undefined,
  [AnalyticsQueryParams.Granularity]: undefined,
} as const;

const ShareLinksTabContent: FunctionComponent = () => {
  const { translate } = useTranslation();
  const { query } = useRouter();
  const [subTabQuery, setSubTabQuery] = useQueryParams(subTabQueryParamKeys);
  const { data: collectiblesMetadata } = useGetMetadata(itemconfigurationClient);
  const showSubTabs =
    collectiblesMetadata !== undefined &&
    'isMarketplaceAffiliateLinkUiEnabled' in collectiblesMetadata &&
    collectiblesMetadata.isMarketplaceAffiliateLinkUiEnabled;

  const subTabQueryValue = readQueryValue(subTabQuery[AnalyticsQueryParams.ShareLinksTab]);
  const selectedSubTab =
    subTabQueryValue && isValidEnumValue(ShareLinksSubTab, subTabQueryValue)
      ? subTabQueryValue
      : ShareLinksSubTab.ExperienceLinks;

  const onSelectSubTab = useCallback(
    (_: SyntheticEvent, value: ShareLinksSubTab) => {
      setSubTabQuery({
        ...clearedShareLinksSurfaceQueryParams,
        [AnalyticsQueryParams.ShareLinksTab]: value,
      });
    },
    [setSubTabQuery],
  );

  const manageShareLinksHref = dashboard.getUrl(
    readQueryValue(query.groupId),
    undefined,
    'ShareLink',
  );

  const manageShareLinksButton = (
    <Flex>
      <Button
        variant='contained'
        color='secondary'
        size='large'
        component={Link}
        href={manageShareLinksHref}>
        {translate('Label.ViewShareLinksV2')}
      </Button>
    </Flex>
  );

  const experienceLinksContent = (
    <>
      <AffiliateProgramBanner style={{ marginBottom: '24px' }} />
      {manageShareLinksButton}
      <CreatorRewardsShareLinksAnalytics />
    </>
  );

  const marketplaceLinksContent = (
    <>
      {manageShareLinksButton}
      <MarketplaceAffiliateLinksAnalytics />
    </>
  );

  if (!showSubTabs) {
    return (
      <AnalyticsTabContentLayout controls={[]}>{experienceLinksContent}</AnalyticsTabContentLayout>
    );
  }

  return (
    <AnalyticsTabContentLayout controls={[]}>
      <Tabs
        value={selectedSubTab}
        onChange={onSelectSubTab}
        orientation='horizontal'
        variant='scrollable'
        data-testid='share-links-sub-tabs'>
        <Tab
          label={translate('Label.ExperienceAffiliateLinks')}
          value={ShareLinksSubTab.ExperienceLinks}
        />
        <Tab
          label={translate('Label.MarketplaceAffiliateLinks')}
          value={ShareLinksSubTab.MarketplaceLinks}
        />
      </Tabs>
      <Divider className='margin-bottom-medium' />
      {selectedSubTab === ShareLinksSubTab.ExperienceLinks
        ? experienceLinksContent
        : marketplaceLinksContent}
    </AnalyticsTabContentLayout>
  );
};

export default withTranslation(ShareLinksTabContent, [
  TranslationNamespace.ShareLinkAnalytics,
  TranslationNamespace.Analytics,
  TranslationNamespace.Creations,
]);
