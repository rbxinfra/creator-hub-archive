import type { FC } from 'react';
import { RAQIV2DateRangeType, RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { withTranslation } from '@rbx/intl';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import { ChartActionsProvider } from '@modules/experience-analytics-shared/components/RAQIV2/ChartActionsContext';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import { UniverseAnalyticsTabLayoutProviders } from '@modules/experience-analytics-shared/pages/getUniverseAnalyticsTabLayout';
import {
  CreatorAnalyticsPageMode,
  type AnalyticsPageConfigDateOptions,
  type CreatorAnalyticsEmbeddedSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  analyticsComponentConfigJoinsByPlace,
  analyticsComponentConfigSavedPlaceFallbacks,
} from './playerRoutingAnalyticsConfigs';

const playerRoutingAnalyticsConfig: CreatorAnalyticsEmbeddedSurfaceConfig = {
  debugPageName: 'PlayerRouting',
  mode: CreatorAnalyticsPageMode.Embedded,
  resourceTypes: [RAQIV2ChartResourceType.Universe],
  // The start place metrics keep 28 days of data.
  timeRangeOptions: {
    type: 'dateRange',
    supportedRanges: [RAQIV2DateRangeType.Last7Days, RAQIV2DateRangeType.Last28Days],
    defaultRange: RAQIV2DateRangeType.Last7Days,
    excludeEndDateInRange: false,
    maxEndDateOffset: 0,
  } as const satisfies AnalyticsPageConfigDateOptions,
  surfaceAnnotationOptions: {
    supportedAnnotationTypes: [],
    defaultAnnotationTypes: [],
    showAnnotationsControl: false,
  },
  granularity: { fixed: RAQIV2MetricGranularity.OneDay },
  filterDimensions: [],
  breakdownDimensions: [],
  body: [analyticsComponentConfigJoinsByPlace, analyticsComponentConfigSavedPlaceFallbacks],
};

const PlayerRoutingAnalyticsContainer: FC = () => (
  <div className='padding-top-xlarge'>
    <UniverseAnalyticsTabLayoutProviders>
      <ChartActionsProvider value={false}>
        <CreatorAnalyticsLayout config={playerRoutingAnalyticsConfig} />
      </ChartActionsProvider>
    </UniverseAnalyticsTabLayoutProviders>
  </div>
);

export default withTranslation(PlayerRoutingAnalyticsContainer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.Matchmaking,
  TranslationNamespace.Navigation,
]);
