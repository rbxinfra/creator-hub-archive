'use memo';

import type { FC } from 'react';
import { useMemo } from 'react';
import { RAQIV2MetricToSupportsPeriodSummary } from '@rbx/creator-hub-analytics-config';
import { RobuxIcon } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import GenericSummaryCard from '@modules/charts-generic/cards/summaryCards/GenericSummaryCard';
import { isNumericChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import ComparisonChip from '@modules/charts-generic/charts/ComparisonChip';
import formatChartUnit from '@modules/charts-generic/charts/formatChartUnit';
import { formatSingleDate } from '@modules/charts-generic/charts/formatters/timeFormatters';
import { NumberContext, NumberIcon } from '@modules/charts-generic/charts/numberFormatters';
import { noDataSymbol } from '@modules/charts-generic/components/MetricValue/MetricValue';
import { useAnalyticsCurrentSingleDateBundle } from '@modules/charts-generic/context/AnalyticsQuerySingleDateBundleContext';
import useLocale from '@modules/charts-generic/context/useLocale';
import ChartResourceType from '@modules/charts-generic/enums/ChartResourceType';
import ChartSummaryType from '@modules/charts-generic/enums/ChartSummaryType';
import type { AnalyticsQueryGatewayPeriodSummary } from '@modules/clients/analytics/analyticsQueryGateway';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { getPeriodSummaryBaseMetricForL7 } from '../../../chartConfigurator/l7MetricMapping';
import { RAQIV2SummaryCardStyle } from '../../../constants/RAQIV2PredefinedSummaryCardConfig';
import { RAQIV2SummaryCardType } from '../../../constants/RAQIV2SummaryCardType';
import type { RAQIV2CompoundSingleMetricSummaryType } from '../../../enums/RAQIV2SummaryType';
import usePeriodSummaryBridgeEnabled from '../../../hooks/usePeriodSummaryBridgeEnabled';
import useRAQIV2Summary from '../../../hooks/useRAQIV2Summary';
import useRAQIV2TranslationDependencies from '../../../hooks/useRAQIV2TranslationDependencies';
import { getUIMetricFromAtomicMetricLike, isComputedMetric } from '../../../types/ComputedMetric';
import type RAQIV2ChartSpec from '../../../types/RAQIV2ChartSpec';
import type { GenericRAQIV2SummaryLabel } from '../../../types/RAQIV2SummaryCardShared';
import { generateAnalyticsNumberFormattingSpec } from '../../../utils/analyticsNumberFormattingSpec';
import { getMetricLabelFromMetricLike } from '../../../utils/metricLikeSemantics';

export type GenericRAQIV2SummaryCardProps = {
  spec: RAQIV2ChartSpec;
  summaryType: RAQIV2CompoundSingleMetricSummaryType;
  label?: GenericRAQIV2SummaryLabel;
  labelText?: FormattedText;
  truncateLabelWithTooltip?: boolean;
  ignoreCache?: boolean;
  fullWidth?: boolean;
  unavailableValue?: FormattedText;
  /**
   * When true, the card fetches comparison data and renders a comparison chip
   * (e.g. ↑ 2.4%) next to the value. Opt-in to avoid issuing extra comparison
   * requests for cards that don't need it.
   */
  showComparisonChip?: boolean;
  /**
   * Uses an already-resolved backend period summary instead of the bridge response.
   * This lets callers that own the request lifecycle render the same card state.
   */
  periodSummaryOverride?: AnalyticsQueryGatewayPeriodSummary;
};

// TODO(shumingxu, 04/15/2024): DSA-2249: Consolidate performance and audience pages' summaries to use
// the same component. This is dependent on migrating them to RAQI.
const GenericRAQIV2MetricSummaryCard: FC<GenericRAQIV2SummaryCardProps> = ({
  spec,
  summaryType,
  label,
  labelText,
  truncateLabelWithTooltip,
  ignoreCache,
  fullWidth,
  unavailableValue,
  showComparisonChip,
  periodSummaryOverride,
}) => {
  const locale = useLocale();
  const { date } = useAnalyticsCurrentSingleDateBundle();
  const translationDependencies = useRAQIV2TranslationDependencies();
  const isUnavailable = unavailableValue !== undefined;
  const { isReady: isPeriodSummaryBridgeReady, isEnabled: isPeriodSummaryBridgeEnabled } =
    usePeriodSummaryBridgeEnabled(
      spec.resource.type === ChartResourceType.Universe ? spec.resource.id : undefined,
    );
  // Both backend methods are period averages, so only Average cards can use
  // them; fetching on a Total card would issue a companion request the card
  // then discards.
  const summaryMetric = isComputedMetric(spec.metric)
    ? getPeriodSummaryBaseMetricForL7(spec.metric)
    : getUIMetricFromAtomicMetricLike(spec.metric);
  const supportsPeriodSummary =
    summaryType.type === ChartSummaryType.Average &&
    summaryMetric !== undefined &&
    RAQIV2MetricToSupportsPeriodSummary[summaryMetric];
  const { summary, periodSummary, periodSummaryComparisonChip, ...requestResult } =
    useRAQIV2Summary(
      spec,
      summaryType,
      ignoreCache,
      showComparisonChip ?? false,
      isPeriodSummaryBridgeEnabled && supportsPeriodSummary,
      // Wait for contextual flag readiness before the initial request: once the
      // flag resolves, `fetchPeriodSummary` changes the request options, and
      // issuing the base request before that would replay it.
      !isUnavailable && isPeriodSummaryBridgeReady,
    );
  const chartState = useMemo(() => {
    if (isUnavailable) {
      return {
        isDataLoading: false,
        isResponseFailed: false,
        isUserForbidden: false,
        error: null,
      };
    }
    return {
      isDataLoading: requestResult.isDataLoading,
      isResponseFailed: requestResult.isResponseFailed,
      isUserForbidden: requestResult.isUserForbidden,
      error: requestResult.error,
    };
  }, [
    isUnavailable,
    requestResult.error,
    requestResult.isDataLoading,
    requestResult.isResponseFailed,
    requestResult.isUserForbidden,
  ]);

  // Only substitute the client-side value when the backend method's semantics
  // match the configured summary type. Both methods are period averages, so
  // neither may replace a Total card's summed value.
  const applicablePeriodSummary =
    summaryType.type === ChartSummaryType.Average
      ? (periodSummaryOverride ?? periodSummary ?? undefined)
      : undefined;
  const numericSummary = summary && isNumericChartSummaryItemSpec(summary) ? summary : null;

  const periodSummaryLabel = useMemo((): FormattedText | undefined => {
    if (applicablePeriodSummary?.method === 'WEIGHTED_AVERAGE') {
      return translationDependencies.tPendingTranslation(
        'Average over selected period',
        'Label for a backend-computed weighted average over the selected time range.',
        translationKey('Label.AverageOverSelectedPeriod', TranslationNamespace.Analytics),
      );
    }
    if (applicablePeriodSummary?.method === 'AVERAGE_OF_DAILY_VALUES') {
      return translationDependencies.tPendingTranslation(
        'Average of daily values',
        'Label for an arithmetic mean of daily values over the selected time range.',
        translationKey('Label.AverageOfDailyValues', TranslationNamespace.Analytics),
      );
    }
    return undefined;
  }, [applicablePeriodSummary?.method, translationDependencies]);

  const translatedLabelKey = useMemo(() => {
    const labelKey = label?.key;
    const labelType = label?.type;

    if (!labelKey || labelType == null) {
      return undefined;
    }

    switch (labelType) {
      case 'dateAsStartDate':
        return translationDependencies.translate(labelKey, {
          date: formatSingleDate(locale, date),
        });
      case 'simple':
        return translationDependencies.translate(labelKey);
    }

    const exhaustiveCheck: never = labelType;
    return exhaustiveCheck;
  }, [label?.key, label?.type, translationDependencies, locale, date]);

  const metricLabel: FormattedText = useMemo(
    () =>
      // Explicit caller/configured labels stay authoritative. The adapter's
      // client-side label (e.g. "Hourly average over selected period") keeps
      // precedence over the method-derived label so enabling the bridge does
      // not change label wording for cards that already have one.
      labelText ??
      translatedLabelKey ??
      numericSummary?.specificLabel ??
      periodSummaryLabel ??
      getMetricLabelFromMetricLike(spec.metric, translationDependencies),
    [
      labelText,
      periodSummaryLabel,
      spec.metric,
      numericSummary?.specificLabel,
      translatedLabelKey,
      translationDependencies,
    ],
  );

  const translatedTooltip = useMemo(
    () => (label?.tooltip ? translationDependencies.translate(label.tooltip) : undefined),
    [label, translationDependencies],
  );

  // When the client-side request succeeds but returns no data points, a valid
  // backend period summary can still be shown instead of the no-data symbol.
  // A failed client request rejects the whole request, so no backend summary
  // reaches this card and `GenericSummaryCard` shows its failure state.
  // Without a client summary there is no adapter formatting spec, so build the
  // same Average chart-summary spec the adapter would have used.
  const fallbackFormattingSpec = useMemo(
    () =>
      generateAnalyticsNumberFormattingSpec({
        metric: spec.metric,
        context: NumberContext.ChartSummary,
        numberContextMetadata: {
          chartSpec: null,
          chartSummaryType: ChartSummaryType.Average,
        },
      }),
    [spec.metric],
  );
  // Format only when there is a value to show: the fallback spec must not put
  // a Robux icon next to the no-data symbol.
  const displayed = useMemo(() => {
    if (applicablePeriodSummary) {
      return {
        value: applicablePeriodSummary.value,
        formattingSpec: numericSummary?.formattingSpec ?? fallbackFormattingSpec,
      };
    }
    return numericSummary
      ? { value: numericSummary.value, formattingSpec: numericSummary.formattingSpec }
      : undefined;
  }, [applicablePeriodSummary, fallbackFormattingSpec, numericSummary]);
  const formattedValue = useMemo(() => {
    if (unavailableValue !== undefined) {
      return unavailableValue;
    }
    return displayed
      ? formatChartUnit(displayed.value, displayed.formattingSpec, translationDependencies)
      : noDataSymbol;
  }, [displayed, translationDependencies, unavailableValue]);

  const formattedLabel = useMemo(
    () => ({ labelText: metricLabel, tooltip: translatedTooltip }),
    [metricLabel, translatedTooltip],
  );

  // Auto-detect Robux icon for metrics whose formatting spec resolves to
  // `NumberIcon.Robux`. This mirrors the existing chart behavior (see
  // `ChartSummaryItem`) so any summary card backed by a Robux-unit metric
  // renders the Robux icon without per-card config.
  //
  // Luobu safety: `getIconForUnit` in `analyticsNumberFormattingSpec.ts`
  // already gates `NumberIcon.Robux` on `process.env.buildTarget !== 'luobu'`,
  // so this check is transitively Luobu-safe — no explicit `buildTarget`
  // guard is needed here.
  const valueLeadingIcon = useMemo(
    () =>
      displayed?.formattingSpec.icon === NumberIcon.Robux ? (
        <RobuxIcon fontSize='large' />
      ) : undefined,
    [displayed?.formattingSpec.icon],
  );

  // Mirrors `ChartSummaryItem`: `numberContextMetadata` is a sibling field on
  // the summary spec (not part of `comparisonChipSpec`) and must be threaded
  // through explicitly so `ComparisonChip` can pick up
  // `inRoundedComparisonChipContext` for 0-decimal rounding.
  // The chip must compare the same kind of value the card shows. When the card
  // shows the backend value, only a chip built from both backend summaries is
  // valid; the client chip compares client-side means and could disagree with
  // the displayed number, so the chip is omitted instead. A caller-supplied
  // override has no matching comparison, so it never gets a chip.
  const comparisonChipSpec = applicablePeriodSummary
    ? periodSummaryOverride
      ? undefined
      : periodSummaryComparisonChip
    : numericSummary?.comparisonChipSpec;
  const comparisonChip = useMemo(
    () =>
      showComparisonChip && comparisonChipSpec ? (
        <ComparisonChip
          {...comparisonChipSpec}
          numberContextMetadata={numericSummary?.numberContextMetadata}
        />
      ) : undefined,
    [comparisonChipSpec, numericSummary?.numberContextMetadata, showComparisonChip],
  );

  return (
    <GenericSummaryCard
      label={formattedLabel}
      value={formattedValue}
      valueLeadingIcon={isUnavailable ? undefined : valueLeadingIcon}
      comparisonChip={isUnavailable ? undefined : comparisonChip}
      {...chartState}
      fullWidth={fullWidth}
      truncateLabelWithTooltip={truncateLabelWithTooltip}
      styleConfig={RAQIV2SummaryCardStyle[RAQIV2SummaryCardType.TopBreakdown]}
    />
  );
};

export default GenericRAQIV2MetricSummaryCard;
