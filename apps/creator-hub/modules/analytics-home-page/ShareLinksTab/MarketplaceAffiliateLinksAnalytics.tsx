import type { FunctionComponent } from 'react';
import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
} from '@rbx/creator-hub-analytics-config';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import getCreatorAnalyticsPageLayout from '@modules/experience-analytics-shared/pages/getCreatorAnalyticsPageLayout';
import type { CreatorAnalyticsEmbeddedSurfaceConfig } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { CreatorAnalyticsPageMode } from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { RAQIV2SpecialLayoutType } from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import {
  chartConfigMarketplaceAffiliateAttributedPurchases,
  chartConfigMarketplaceAffiliateAttributedSpend,
  chartConfigMarketplaceAffiliateClicks,
  chartConfigMarketplaceAffiliateConversionRate,
  chartConfigMarketplaceAffiliateEstimatedPayout,
  chartConfigMarketplaceAffiliateUniqueClicks,
} from './marketplaceAffiliateChartConfigs';

const marketplaceAffiliateLinksConfig: CreatorAnalyticsEmbeddedSurfaceConfig = {
  mode: CreatorAnalyticsPageMode.Embedded,
  debugPageName: 'MarketplaceAffiliateLinks',
  resourceTypes: [RAQIV2ChartResourceType.User],
  // Pinned to daily rather than offered as a choice: unique clicks are stored as a
  // per-day count, not an HLL/theta sketch, so rolling days up into weeks or months
  // sums the dailies and overcounts anyone who clicked on more than one day.
  granularity: { fixed: RAQIV2MetricGranularity.OneDay },
  breakdownDimensions: [
    RAQIV2Dimension.MarketplaceAffiliateLinkId,
    RAQIV2Dimension.MarketplaceAffiliateLinkItemId,
  ],
  defaultBreakdown: [RAQIV2Dimension.MarketplaceAffiliateLinkId],
  filterDimensions: [],
  timeRangeOptions: {
    type: 'dateRange',
    supportedRanges: [
      RAQIV2DateRangeType.Last7Days,
      RAQIV2DateRangeType.Last28Days,
      RAQIV2DateRangeType.Last90Days,
    ],
    defaultRange: RAQIV2DateRangeType.Last28Days,
  },
  surfaceAnnotationOptions: {
    supportedAnnotationTypes: [],
    defaultAnnotationTypes: [],
    showAnnotationsControl: false,
  },
  body: [
    {
      type: RAQIV2SpecialLayoutType.TwoPerRowLayout,
      stackOnCompact: true,
      items: [
        chartConfigMarketplaceAffiliateClicks,
        chartConfigMarketplaceAffiliateUniqueClicks,
        chartConfigMarketplaceAffiliateAttributedPurchases,
        chartConfigMarketplaceAffiliateConversionRate,
        chartConfigMarketplaceAffiliateAttributedSpend,
        chartConfigMarketplaceAffiliateEstimatedPayout,
      ],
    },
  ],
};

const MarketplaceAffiliateLinksAnalytics: FunctionComponent = () => {
  return getCreatorAnalyticsPageLayout(
    <CreatorAnalyticsLayout config={marketplaceAffiliateLinksConfig} />,
  );
};

export default MarketplaceAffiliateLinksAnalytics;
