'use memo';

import { useMemo } from 'react';
import { RAQIV2DateRangeType, RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { analyticsEngagementNavigationItem } from '@modules/charts-generic/constants/analyticsNavigationItems';
import type { AnalyticsDocLink } from '@modules/charts-generic/types/AnalyticsDocLink';
import { AnnotationType, RAQIV2ChartResourceType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import {
  chartConfigDailyActiveUsers,
  chartConfigEngagementAveragePlayTimePerDAU,
  chartConfigEngagementAverageSessionTime,
  chartConfigEngagementNewUserSessionTimeRetention,
  chartConfigEngagementSessions,
  chartConfigEngagementTotalPlayTime,
  chartConfigMonthlyActiveUsers,
} from '@modules/experience-analytics-shared/constants/chart-configs/PredefinedChartConfigLiterals';
import {
  tabbedChartConfigDailyActiveUsers,
  tabbedChartConfigEngagementSessionTime,
} from '@modules/experience-analytics-shared/constants/chart-configs/PredefinedTabbedChartConfigLiterals';
import { UniverseAnalyticsTabLayoutProviders } from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsTabLayout';
import {
  CreatorAnalyticsPageMode,
  EndDateBehavior,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import type {
  AnalyticsPageConfigAnnotationOptions,
  AnalyticsPageConfigDateOptions,
  CreatorAnalyticsUntabbedPageConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { RAQIV2SpecialLayoutType } from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import engagementDimensions from './engagementDimensions';

const engagementDocLink: AnalyticsDocLink = '/docs/production/analytics/engagement';
const userAcquisitionDocLink: AnalyticsDocLink = '/docs/production/analytics/acquisition';

const EngagementConfiguredView = () => {
  const engagementPageConfig: CreatorAnalyticsUntabbedPageConfig = useMemo(
    () => ({
      mode: CreatorAnalyticsPageMode.Untabbed,
      debugPageName: 'Engagement',
      title: analyticsEngagementNavigationItem.title,
      description: {
        standard: translationKey(
          'Description.TakeActionEngagement',
          TranslationNamespace.Analytics,
        ),
        mobile: translationKey(
          'Description.TakeActionEngagementMobile',
          TranslationNamespace.Analytics,
        ),
      },
      docLinks: [engagementDocLink, userAcquisitionDocLink],
      resourceTypes: [RAQIV2ChartResourceType.Universe],
      timeRangeOptions: {
        type: 'dateRange',
        supportedRanges: [
          RAQIV2DateRangeType.Last7Days,
          RAQIV2DateRangeType.Last28Days,
          RAQIV2DateRangeType.Last56Days,
          RAQIV2DateRangeType.Last90Days,
          RAQIV2DateRangeType.Custom,
        ],
        defaultRange: RAQIV2DateRangeType.Last28Days,
        excludeEndDateInRange: false,
        maxEndDateOffset: 0,
        maxStartDateOffsetDays: 365 * 2,
        maxRangeDays: 365 * 2 + 1,
      } as const satisfies AnalyticsPageConfigDateOptions,
      surfaceAnnotationOptions: {
        supportedAnnotationTypes: [
          AnnotationType.AdsActivity,
          AnnotationType.PlaceIcon,
          AnnotationType.PlaceThumbnail,
          AnnotationType.PlaceVideo,
          AnnotationType.PlaceVersion,
          AnnotationType.Benchmark,
          AnnotationType.LiveEvent,
          AnnotationType.ConfigVersion,
          AnnotationType.Announcement,
        ],
        defaultAnnotationTypes: [AnnotationType.Benchmark, AnnotationType.LiveEvent],
        showAnnotationsControl: true,
      } as const satisfies AnalyticsPageConfigAnnotationOptions,
      granularity: {
        options: [
          RAQIV2MetricGranularity.OneDay,
          RAQIV2MetricGranularity.OneWeek,
          RAQIV2MetricGranularity.OneMonth,
        ],
      },
      breakdownDimensions: engagementDimensions,
      filterDimensions: engagementDimensions,
      body: [
        chartConfigDailyActiveUsers,
        tabbedChartConfigDailyActiveUsers,
        chartConfigEngagementAveragePlayTimePerDAU,
        chartConfigEngagementTotalPlayTime,
        chartConfigEngagementAverageSessionTime,
        tabbedChartConfigEngagementSessionTime,
        chartConfigEngagementNewUserSessionTimeRetention,
        chartConfigEngagementSessions,
        {
          type: RAQIV2SpecialLayoutType.FullWidthLayout,
          items: [chartConfigMonthlyActiveUsers],
        },
      ],
      endDateBehavior: EndDateBehavior.LatestAvailableForMetrics,
    }),
    [],
  );

  return (
    <UniverseAnalyticsTabLayoutProviders>
      <CreatorAnalyticsLayout config={engagementPageConfig} />
    </UniverseAnalyticsTabLayoutProviders>
  );
};

export default EngagementConfiguredView;
