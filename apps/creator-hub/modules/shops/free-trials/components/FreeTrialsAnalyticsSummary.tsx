import { useMemo } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { withTranslation } from '@rbx/intl';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import CreatorAnalyticsLayout from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorAnalyticsLayout';
import {
  CreatorAnalyticsPageMode,
  type AnalyticsComponentConfig,
  type CreatorAnalyticsEmbeddedSurfaceConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2PageConfig';
import {
  RAQIV2SpecialLayoutType,
  type RAQIV2SpecialLayoutConfig,
} from '@modules/experience-analytics-shared/types/RAQIV2SpecialLayoutConfig';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { createCustomSummaryCard } from '../../utils/summaryMetrics';
import {
  PercentPassesEnabledSummaryCard,
  TrialsStartedSummaryCard,
} from './FreeTrialsAnalyticsSummaryCards';

const SUMMARY_CARD_MIN_WIDTH = 200;
const SUMMARY_CARD_GAP = 16;
const MAX_SUMMARY_CARDS_PER_ROW = 5;

/**
 * `RowLayout` styling for summary cards that share the row equally, wrap once they'd shrink
 * below the minimum width, and never grow past a 1/MAX_SUMMARY_CARDS_PER_ROW share of the row.
 */
const summaryCardRowStylingOverride = {
  // The layout's default MUI `spacing` would add padding on top of the grid `gap`.
  spacing: 0,
  style: {
    display: 'grid',
    // `auto-fill` keeps empty tracks, so a few cards keep the width they'd have in a full row.
    gridTemplateColumns: `repeat(auto-fill, minmax(max(min(${SUMMARY_CARD_MIN_WIDTH}px, 100%), calc((100% - ${(MAX_SUMMARY_CARDS_PER_ROW - 1) * SUMMARY_CARD_GAP}px) / ${MAX_SUMMARY_CARDS_PER_ROW})), 1fr))`,
    gap: `${SUMMARY_CARD_GAP}px`,
    paddingTop: '20px',
  },
} as const satisfies RAQIV2SpecialLayoutConfig<AnalyticsComponentConfig>['stylingOverride'];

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
