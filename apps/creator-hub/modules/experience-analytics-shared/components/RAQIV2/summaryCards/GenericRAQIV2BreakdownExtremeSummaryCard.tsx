'use memo';

import type { FC } from 'react';
import { useMemo } from 'react';
import { RobuxIcon } from '@rbx/ui';
import type { FormattedText } from '@modules/analytics-translations/types';
import GenericSummaryCard from '@modules/charts-generic/cards/summaryCards/GenericSummaryCard';
import { isNumericChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import formatChartUnit from '@modules/charts-generic/charts/formatChartUnit';
import { NumberIcon } from '@modules/charts-generic/charts/numberFormatters';
import { noDataSymbol } from '@modules/charts-generic/components/MetricValue/MetricValue';
import genericRAQIV2TopBreakdownSummaryCardAdapter from '../../../adapters/genericRAQIV2TopBreakdownSummaryCardAdapter';
import { RAQIV2SummaryCardStyle } from '../../../constants/RAQIV2PredefinedSummaryCardConfig';
import { RAQIV2SummaryCardType } from '../../../constants/RAQIV2SummaryCardType';
import useRAQIV2Request from '../../../hooks/useRAQIV2Request';
import useRAQIV2TranslationDependencies from '../../../hooks/useRAQIV2TranslationDependencies';
import type { MakeRAQIV2RequestOptions } from '../../../utils/makeRAQIV2Request';
import { getMetricLabelFromMetricLike } from '../../../utils/metricLikeSemantics';
import type { GenericRAQIV2SummaryCardProps } from './GenericRAQIV2MetricSummaryCard';

// Only the Metric card props this card honors. Comparison chips and period
// summaries are not supported, so they are excluded from the accepted props.
type BreakdownExtremeSummaryCardProps = Pick<
  GenericRAQIV2SummaryCardProps,
  | 'spec'
  | 'summaryType'
  | 'label'
  | 'labelText'
  | 'truncateLabelWithTooltip'
  | 'ignoreCache'
  | 'fullWidth'
  | 'unavailableValue'
> & {
  extreme: 'min' | 'max';
};

/**
 * Shows the smallest or largest per-breakdown value of a metric.
 *
 * The request is the breakdown query itself (no total series, no comparison),
 * so it shares the gateway cache entry of a table column with the same
 * metric, breakdown, and granularity. Funnels uses `min` for total conversion
 * and `max` for the total user or session count.
 */
const GenericRAQIV2BreakdownExtremeSummaryCard: FC<BreakdownExtremeSummaryCardProps> = ({
  spec,
  summaryType,
  label,
  labelText,
  truncateLabelWithTooltip,
  ignoreCache,
  fullWidth,
  unavailableValue,
  extreme,
}) => {
  const isUnavailable = unavailableValue !== undefined;
  const labelKey = label?.key;
  const tooltip = label?.tooltip;
  const translationDependencies = useRAQIV2TranslationDependencies();
  const granularity = spec.granularity;

  const requestOptions: MakeRAQIV2RequestOptions = useMemo(
    () => ({ fetchTotalSeries: false, fetchComparison: undefined }),
    [],
  );
  const requestResult = useRAQIV2Request(spec, requestOptions, ignoreCache);
  const { data: raqiData } = requestResult;
  const chartState = useMemo(
    () =>
      isUnavailable
        ? { isDataLoading: false, isResponseFailed: false, isUserForbidden: false, error: null }
        : {
            isDataLoading: requestResult.isDataLoading,
            isResponseFailed: requestResult.isResponseFailed,
            isUserForbidden: requestResult.isUserForbidden,
            error: requestResult.error,
          },
    [
      isUnavailable,
      requestResult.error,
      requestResult.isDataLoading,
      requestResult.isResponseFailed,
      requestResult.isUserForbidden,
    ],
  );

  const { summary } = useMemo(
    () =>
      genericRAQIV2TopBreakdownSummaryCardAdapter({
        spec,
        responses: raqiData ?? { response: null },
        summaryType,
        granularity,
        translationDependencies,
        extreme,
      }),
    [extreme, raqiData, granularity, spec, summaryType, translationDependencies],
  );

  const translatedLabelKey = useMemo(
    () => (labelKey ? translationDependencies.translate(labelKey) : undefined),
    [labelKey, translationDependencies],
  );
  const metricLabel: FormattedText = useMemo(
    () =>
      labelText ??
      translatedLabelKey ??
      getMetricLabelFromMetricLike(spec.metric, translationDependencies),
    [labelText, spec.metric, translatedLabelKey, translationDependencies],
  );

  const translatedTooltip = useMemo(
    () => (tooltip ? translationDependencies.translate(tooltip) : undefined),
    [tooltip, translationDependencies],
  );

  const formattedValue = useMemo(() => {
    if (unavailableValue !== undefined) {
      return unavailableValue;
    }
    if (!summary || !isNumericChartSummaryItemSpec(summary)) {
      return noDataSymbol;
    }
    return formatChartUnit(summary.value, summary.formattingSpec, translationDependencies);
  }, [summary, translationDependencies, unavailableValue]);

  const formattedLabel = useMemo(
    () => ({ labelText: metricLabel, tooltip: translatedTooltip }),
    [metricLabel, translatedTooltip],
  );

  const valueLeadingIcon = useMemo(
    () =>
      !isUnavailable &&
      summary &&
      isNumericChartSummaryItemSpec(summary) &&
      summary.formattingSpec.icon === NumberIcon.Robux ? (
        <RobuxIcon fontSize='large' />
      ) : undefined,
    [isUnavailable, summary],
  );

  return (
    <GenericSummaryCard
      label={formattedLabel}
      value={formattedValue}
      valueLeadingIcon={valueLeadingIcon}
      fullWidth={fullWidth}
      truncateLabelWithTooltip={truncateLabelWithTooltip}
      styleConfig={RAQIV2SummaryCardStyle[RAQIV2SummaryCardType.Metric]}
      {...chartState}
    />
  );
};

export default GenericRAQIV2BreakdownExtremeSummaryCard;
