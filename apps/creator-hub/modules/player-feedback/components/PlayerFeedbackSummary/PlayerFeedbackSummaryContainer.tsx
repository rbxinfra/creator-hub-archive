import { useMemo } from 'react';
import { RAQIV2DateRangeType } from '@rbx/creator-analytics/configured';
import withNamespaceSwitchedTranslation from '@modules/analytics-translations/withNamespaceSwitchedTranslation';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import { InsightTypeV2 } from '@modules/clients/analytics';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import { useGetMostRecentInsightsV2Specs } from '@modules/experience-analytics-shared/hooks/useGetInsightsV2Specs';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import PlayerFeedbackSummaryInsightCard from './PlayerFeedbackSummaryInsightCard';

const PlayerFeedbackSummaryContainer = () => {
  const { rangeType } = useAnalyticsCurrentDateRangeBundle();
  const { id: universeId } = useUniverseResource();

  const insightType = useMemo(() => {
    if (rangeType === RAQIV2DateRangeType.Last28Days) {
      return InsightTypeV2.PlayerFeedbackReport28Days;
    }
    return InsightTypeV2.PlayerFeedbackReport7Days;
  }, [rangeType]);
  const specs = useGetMostRecentInsightsV2Specs(universeId, [insightType]);

  if (specs.data?.insightCardSpecs[0]?.type !== insightType) {
    return null;
  }

  if (rangeType !== RAQIV2DateRangeType.Last28Days && rangeType !== RAQIV2DateRangeType.Last7Days) {
    return null;
  }

  if (specs.data?.insightCardSpecs.length === 0 || !specs.data?.insightCardSpecs[0]) {
    return null;
  }

  return (
    <PlayerFeedbackSummaryInsightCard
      id={specs.data?.insightCardSpecs[0].insightId ?? ''}
      universeId={universeId}
      reportSummary={specs.data?.insightCardSpecs[0].reportSummary}
      reportType={insightType}
    />
  );
};

// PlayerFeedback is listed last so its keys win plain lookups: Analytics also defines
// Action.ViewReport ("View Report"), and the card needs PlayerFeedback's "View report".
export default withNamespaceSwitchedTranslation(PlayerFeedbackSummaryContainer, [
  TranslationNamespace.Analytics,
  TranslationNamespace.AnalyticsAssistant,
  TranslationNamespace.PlayerFeedback,
]);
