import { useMemo } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { withTranslation } from '@rbx/intl';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import {
  CreatorAnalyticsPageMode,
  type CreatorAnalyticsEmbeddedSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import { RAQIV2SpecialLayoutType } from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  createCustomSummaryCard,
  createSummaryCardRowStylingOverride,
} from '../../utils/summaryMetrics';
import {
  PercentPassesEnabledSummaryCard,
  TrialsStartedSummaryCard,
} from './FreeTrialsAnalyticsSummaryCards';

const summaryCardRowStylingOverride = createSummaryCardRowStylingOverride(5, {
  paddingTop: '20px',
});

const buildFreeTrialsAnalyticsConfig = (
  universeId: number,
): CreatorAnalyticsEmbeddedSurfaceConfig => {
  const summaryCards = [
    createCustomSummaryCard(() => <PercentPassesEnabledSummaryCard universeId={universeId} />),
    createCustomSummaryCard(() => <TrialsStartedSummaryCard />),
  ];

  return {
    debugPageName: 'ShopsFreeTrials',
    mode: CreatorAnalyticsPageMode.Embedded,
    resourceTypes: [RAQIV2ChartResourceType.Universe],
    timeRangeOptions: { type: 'None' },
    surfaceAnnotationOptions: {
      supportedAnnotationTypes: [],
      defaultAnnotationTypes: [],
      showAnnotationsControl: false,
    },
    granularity: { fixed: RAQIV2MetricGranularity.OneDay },
    filterDimensions: [],
    breakdownDimensions: [],
    body: [
      {
        type: RAQIV2SpecialLayoutType.RowLayout,
        items: summaryCards,
        stylingOverride: summaryCardRowStylingOverride,
      },
    ],
  };
};

function FreeTrialsAnalyticsSummary({ universeId }: { universeId: number }) {
  const config = useMemo(() => buildFreeTrialsAnalyticsConfig(universeId), [universeId]);
  return <CreatorAnalyticsLayout config={config} />;
}

export default withTranslation(FreeTrialsAnalyticsSummary, [
  TranslationNamespace.Analytics,
  TranslationNamespace.Controls,
  TranslationNamespace.Error,
  TranslationNamespace.ProductTrials,
]);
