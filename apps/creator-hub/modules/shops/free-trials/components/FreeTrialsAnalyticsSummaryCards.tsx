import { useMemo } from 'react';
import { RAQIV2Metric, RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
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
import AnalyticsComponent from '@modules/experience-analytics-shared/components/RAQIV2/layout/AnalyticsComponent';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import type { GenericRAQIV2SummaryLabel } from '@modules/experience-analytics-shared/types/RAQIV2SummaryCardShared';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useListAllPassesForUniverse } from '@modules/passes/queries/useListAllPassesForUniverse';
import { createMetricSummaryCard } from '../../utils/summaryMetrics';
import type { FreeTrialPass } from '../types';

// TODO: replace with an analytics summary card once a trials-started metric exists.
const TRIALS_STARTED_PLACEHOLDER = 0;

/** Metrics that have an analytics-backed summary card on the free trials tab. */
export type FreeTrialSummaryMetric =
  | 'revenue'
  | 'trialsStarted'
  | 'conversionRate'
  | 'purchaseRate';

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
const freeTrialSummaryMetricConfigs: Record<FreeTrialSummaryMetric, FreeTrialSummaryMetricConfig> =
  {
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

export function PercentPassesEnabledSummaryCard({ universeId }: { universeId: number }) {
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

export function TrialsStartedSummaryCard() {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);
  const locale = useLocale();

  return (
    <GenericSummaryCard
      label={{
        labelText: brandPretranslatedText(translate('Label.TrialsStarted')),
        tooltip: brandPretranslatedText(translate('Description.TrialsStarted')),
      }}
      value={new Intl.NumberFormat(locale).format(TRIALS_STARTED_PLACEHOLDER)}
      truncateLabelWithTooltip
      isDataLoading={false}
      isResponseFailed={false}
      isUserForbidden={false}
    />
  );
}

type FreeTrialsMetricSummaryCardProps = {
  universeId: number;
  metric: FreeTrialSummaryMetric;
};

/** Total of `metric` for the universe over the date range selected on the tab. */
export function FreeTrialsMetricSummaryCard({
  universeId,
  metric,
}: FreeTrialsMetricSummaryCardProps) {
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
    <AnalyticsComponent config={config} chartContext={chartContext} onSelectChartRegion={null} />
  );
}
