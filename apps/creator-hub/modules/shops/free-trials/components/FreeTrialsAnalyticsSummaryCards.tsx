import { useMemo, type ComponentType } from 'react';
import { RAQIV2Metric, RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { useTranslationWithNamespace } from '@rbx/intl';
import {
  brandPretranslatedText,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import GenericSummaryCard from '@modules/charts-generic/cards/summaryCards/GenericSummaryCard';
import { noDataSymbol } from '@modules/charts-generic/components/MetricValue/MetricValue';
import { useAnalyticsCurrentDateRangeBundle } from '@modules/charts-generic/context/AnalyticsQueryDateRangeBundleContext';
import useLocale from '@modules/charts-generic/context/useLocale';
import { RAQIV2ChartResourceType } from '@modules/clients/analytics';
import { AnalyticsComponent } from '@modules/experience-analytics-shared/components/RAQIV2/layout/creatorHubConfiguredComponents';
import CreatorHubConfiguredRenderersProvider from '@modules/experience-analytics-shared/components/RAQIV2/layout/CreatorHubConfiguredRenderersProvider';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import type { GenericRAQIV2SummaryLabel } from '@modules/experience-analytics-shared/types/RAQIV2SummaryCardShared';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useListAllPassesForUniverse } from '@modules/passes/queries/useListAllPassesForUniverse';
import { createMetricSummaryCard } from '../../utils/summaryMetrics';
import type { FreeTrialPass } from '../types';

/** Metrics that have an analytics-backed summary card on the free trials tab. */
type FreeTrialRAQIV2SummaryMetric = 'revenue' | 'trialsStarted' | 'conversionRate' | 'purchaseRate';

type FreeTrialRAQIMetric =
  | typeof RAQIV2Metric.FreeTrialsCreatorRevenue
  | typeof RAQIV2Metric.FreeTrialsRedemptions
  | typeof RAQIV2Metric.FreeTrialsConversionRate
  | typeof RAQIV2Metric.FreeTrialsPurchaseRate;

type FreeTrialSummaryMetricConfig = {
  raqiMetric: FreeTrialRAQIMetric;
  label: GenericRAQIV2SummaryLabel;
};

/** RAQI metric and ProductTrials header/tooltip for each free-trials summary card. */
const freeTrialSummaryMetricConfigs: Record<
  FreeTrialRAQIV2SummaryMetric,
  FreeTrialSummaryMetricConfig
> = {
  revenue: {
    raqiMetric: RAQIV2Metric.FreeTrialsCreatorRevenue,
    label: {
      key: translationKey('Label.Revenue', TranslationNamespace.ProductTrials),
      tooltip: translationKey('Description.Revenue', TranslationNamespace.ProductTrials),
      type: 'simple',
    },
  },
  trialsStarted: {
    raqiMetric: RAQIV2Metric.FreeTrialsRedemptions,
    label: {
      key: translationKey('Label.TrialsStarted', TranslationNamespace.ProductTrials),
      tooltip: translationKey('Description.TrialsStarted', TranslationNamespace.ProductTrials),
      type: 'simple',
    },
  },
  conversionRate: {
    raqiMetric: RAQIV2Metric.FreeTrialsConversionRate,
    label: {
      key: translationKey('Label.ConversionRate', TranslationNamespace.ProductTrials),
      tooltip: translationKey('Description.ConversionRate', TranslationNamespace.ProductTrials),
      type: 'simple',
    },
  },
  purchaseRate: {
    raqiMetric: RAQIV2Metric.FreeTrialsPurchaseRate,
    label: {
      key: translationKey('Label.PurchaseRate', TranslationNamespace.ProductTrials),
      tooltip: translationKey('Description.PurchaseRate', TranslationNamespace.ProductTrials),
      type: 'simple',
    },
  },
};

/** Share of passes with a free trial enabled, from 0 to 1. Null when there are no passes. */
const getPercentPassesEnabled = (passes: readonly FreeTrialPass[]): number | null => {
  if (passes.length === 0) {
    return null;
  }
  const enabledCount = passes.filter((pass) => pass.isTrialEnabled).length;
  return enabledCount / passes.length;
};

type FreeTrialSummaryCardProps = {
  universeId: number;
};

function PercentPassesEnabledSummaryCard({ universeId }: FreeTrialSummaryCardProps) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);
  const locale = useLocale();

  // Same query as the free trials table, so the card reads from the shared cache.
  const {
    data: percentPassesEnabled,
    isLoading,
    isError,
  } = useListAllPassesForUniverse(
    { universeId, isForSale: true },
    { select: getPercentPassesEnabled },
  );

  const value =
    percentPassesEnabled == null
      ? noDataSymbol
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(
          percentPassesEnabled,
        );

  return (
    <GenericSummaryCard
      label={{
        labelText: brandPretranslatedText(translate('Label.PercentPassesEnabled')),
      }}
      value={value}
      truncateLabelWithTooltip
      isDataLoading={isLoading}
      isResponseFailed={isError}
      isUserForbidden={false}
    />
  );
}

/** Summary metrics with their own card instead of a RAQI-backed one */
const freeTrialSummaryMetricOverrides = {
  percentPassesEnabled: PercentPassesEnabledSummaryCard,
} satisfies Record<string, ComponentType<FreeTrialSummaryCardProps>>;

type FreeTrialSummaryMetricOverride = keyof typeof freeTrialSummaryMetricOverrides;

export type FreeTrialSummaryMetric = FreeTrialRAQIV2SummaryMetric | FreeTrialSummaryMetricOverride;

const isOverriddenMetric = (
  metric: FreeTrialSummaryMetric,
): metric is FreeTrialSummaryMetricOverride => metric in freeTrialSummaryMetricOverrides;

/** Total of `metric` for the universe over the date range selected on the tab. */
function FreeTrialsRAQIV2MetricCard({
  universeId,
  metric,
}: FreeTrialSummaryCardProps & { metric: FreeTrialRAQIV2SummaryMetric }) {
  const { startDate, endDate, rangeType } = useAnalyticsCurrentDateRangeBundle();

  const config = useMemo(() => {
    const { raqiMetric, label } = freeTrialSummaryMetricConfigs[metric];
    return {
      ...createMetricSummaryCard(raqiMetric, raqiMetric, { truncateLabelWithTooltip: true }),
      label,
    };
  }, [metric]);

  const chartContext: RAQIV2ChartContext = useMemo(
    () => ({
      resource: { type: RAQIV2ChartResourceType.Universe, id: universeId },
      timeSpec: { startTime: startDate, endTime: endDate, rangeType },
      granularity: RAQIV2MetricGranularity.None,
      timeAxisBounds: 'disabled',
    }),
    [endDate, rangeType, startDate, universeId],
  );

  return (
    <CreatorHubConfiguredRenderersProvider>
      <AnalyticsComponent config={config} chartContext={chartContext} onSelectChartRegion={null} />
    </CreatorHubConfiguredRenderersProvider>
  );
}

type FreeTrialsMetricSummaryCardProps = FreeTrialSummaryCardProps & {
  metric: FreeTrialSummaryMetric;
};

/** Renders the override card for `metric` if it has one, or its RAQI-backed card otherwise. */
export function FreeTrialsMetricSummaryCard({
  universeId,
  metric,
}: FreeTrialsMetricSummaryCardProps) {
  if (isOverriddenMetric(metric)) {
    const OverrideCard = freeTrialSummaryMetricOverrides[metric];
    return <OverrideCard universeId={universeId} />;
  }

  return <FreeTrialsRAQIV2MetricCard universeId={universeId} metric={metric} />;
}
