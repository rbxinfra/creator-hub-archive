import type { FunctionComponent } from 'react';
import { useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Button } from '@rbx/foundation-ui';
import { withTranslation, useTranslation } from '@rbx/intl';
import AffiliateProgramBanner from '@modules/affiliate-program/components/AffiliateProgramBanner';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import AnalyticsTabContentLayout from '@modules/experience-analytics-shared/layout/AnalyticsTabContentLayout';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';
import useGetMetadata from '@modules/react-query/itemConfiguration/itemConfigurationQueries';
import ShareLinksHeader from '@modules/share-links/components/ShareLinksHeader';
import ShareLinkType from '@modules/share-links/components/ShareLinkType';
import ShareLinkTypeChips from '@modules/share-links/components/ShareLinkTypeChips';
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

  const onSelectLinkType = useCallback(
    (linkType: ShareLinkType) => {
      setSubTabQuery({
        ...clearedShareLinksSurfaceQueryParams,
        [AnalyticsQueryParams.ShareLinksTab]:
          linkType === ShareLinkType.Marketplace
            ? ShareLinksSubTab.MarketplaceLinks
            : ShareLinksSubTab.ExperienceLinks,
      });
    },
    [setSubTabQuery],
  );

  const getManageShareLinksHref = (subTab: ShareLinksSubTab) => {
    const manageShareLinksHref = dashboard.getUrl(
      readQueryValue(query.groupId),
      undefined,
      'ShareLink',
    );
    if (subTab !== ShareLinksSubTab.MarketplaceLinks) {
      return manageShareLinksHref;
    }
    // The manage URL has no query at all without a group, so merge rather than append.
    const [path, search] = manageShareLinksHref.split('?');
    const params = new URLSearchParams(search);
    params.set(AnalyticsQueryParams.ShareLinksTab, subTab);
    return `${path}?${params.toString()}`;
  };

  // Without the Marketplace links UI, a Marketplace link type in the URL still shows experience links.
  const isMarketplace = showSubTabs && selectedSubTab === ShareLinksSubTab.MarketplaceLinks;

  return (
    <AnalyticsTabContentLayout controls={[]}>
      <ShareLinksHeader
        className='margin-bottom-large'
        chips={
          showSubTabs ? (
            <ShareLinkTypeChips
              value={isMarketplace ? ShareLinkType.Marketplace : ShareLinkType.Experience}
              onChange={onSelectLinkType}
            />
          ) : undefined
        }
        actions={
          <Button asChild variant='Standard' size='Medium'>
            <Link
              href={getManageShareLinksHref(
                isMarketplace
                  ? ShareLinksSubTab.MarketplaceLinks
                  : ShareLinksSubTab.ExperienceLinks,
              )}>
              {translate('Label.ViewShareLinksV2')}
            </Link>
          </Button>
        }
      />
      {isMarketplace ? (
        <MarketplaceAffiliateLinksAnalytics />
      ) : (
        <>
          <AffiliateProgramBanner style={{ marginBottom: '24px' }} />
          <CreatorRewardsShareLinksAnalytics />
        </>
      )}
    </AnalyticsTabContentLayout>
  );
};

export default withTranslation(ShareLinksTabContent, [
  TranslationNamespace.ShareLinkAnalytics,
  TranslationNamespace.Analytics,
  TranslationNamespace.Creations,
]);
