import type { FC } from 'react';
import React, { useState, useCallback, useMemo } from 'react';
import { ChartAbnormalStatus, SingleChartCardContainer } from '@rbx/analytics-ui';
import { RAQIV2MetricGranularity, RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import { Autocomplete, Grid, TextField } from '@rbx/ui';
import type { TranslationKey } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import RAQIV2GenericChart from '@modules/experience-analytics-shared/components/RAQIV2/RAQIV2GenericChart';
import getAnalyticsMetricDisplayConfig from '@modules/experience-analytics-shared/constants/AnalyticsMetricDisplayConfig';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import type RAQIV2ChartSpec from '@modules/experience-analytics-shared/types/RAQIV2ChartSpec';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ResultsMetric } from '../utils/resultsMetric';
import {
  resultsMetricKey,
  resultsMetricLabel,
  resultsMetricQueryMetric,
  resultsMetricRaqiMetric,
} from '../utils/resultsMetric';

// Do not display chart summaries
const emptySummarySpec = {
  totalSummaryTypes: [],
  perBreakdownSummaryTypes: [],
  aggregatedBreakdownSummaryTypes: [],
};
const comparisonWithoutChip = { chip: false } as const;
// CES marks treatment points that aren't statistically significant with a data status. This chart
// shows group means, not lift, so it draws every point as valid until the lift chart replaces it.
const displayOptions = { hideTotalSeriesInChart: true, hideDataStatusInChart: true };

type ExperimentMetricsResultChartProps = {
  experimentId: string;
  metrics: NonEmptyArray<ResultsMetric>;
  timeSpec: TExplicitTimeRangeSpec;
  isSRMDetected?: boolean;
  // Query the V2 experiment metric for built-in metrics (see `isExperimentMetricsV2Enabled`).
  useV2Metrics?: boolean;
};

const ExperimentMetricsResultChart: FC<ExperimentMetricsResultChartProps> = ({
  experimentId,
  metrics,
  timeSpec,
  isSRMDetected,
  useV2Metrics = false,
}) => {
  const resource = useUniverseResource();
  const { translate } = useTranslationWrapper(useTranslation());

  const [metric, setMetric] = useState<ResultsMetric>(metrics[0]);
  const onValueChange = useCallback((event: React.SyntheticEvent, value: ResultsMetric) => {
    setMetric(value);
  }, []);
  const renderInput = useCallback<
    NonNullable<React.ComponentProps<typeof Autocomplete>['renderInput']>
  >(
    (params) => (
      <TextField
        {...params}
        id='values'
        label={translate(
          translationKey('Label.Metric', TranslationNamespace.UniverseConfigAndExperimentation),
        )}
      />
    ),
    [translate],
  );
  const getOptionLabel = useCallback(
    (option: ResultsMetric) => resultsMetricLabel(option, translate),
    [translate],
  );
  const isOptionEqualToValue = useCallback(
    (option: ResultsMetric, value: ResultsMetric) =>
      resultsMetricKey(option) === resultsMetricKey(value),
    [],
  );

  const {
    chartSpec,
    titleLabel,
    definitionTooltipKey,
  }: {
    chartSpec: RAQIV2ChartSpec;
    // The chart title reads the metric's localized name (creator name for custom
    // metrics), matching the results table and the metric selector above.
    titleLabel: string;
    definitionTooltipKey: TranslationKey;
  } = useMemo(() => {
    // Display config comes from the V1 metric; only the queried metric switches to V2.
    const metricConfig = getAnalyticsMetricDisplayConfig(resultsMetricRaqiMetric(metric));
    return {
      chartSpec: {
        resource,
        timeSpec,
        metric: resultsMetricQueryMetric(metric, useV2Metrics),
        // A user filter requires its corresponding breakdown, so custom metrics
        // must break down by ExperimentMetricKey in addition to ExperimentVariant.
        breakdown:
          metric.type === 'custom'
            ? [RAQIV2Dimension.ExperimentMetricKey, RAQIV2Dimension.ExperimentVariant]
            : [RAQIV2Dimension.ExperimentVariant],
        granularity: RAQIV2MetricGranularity.OneDay,
        filter:
          metric.type === 'custom'
            ? [
                { dimension: RAQIV2Dimension.Experiment, values: [experimentId] },
                {
                  dimension: RAQIV2Dimension.ExperimentMetricKey,
                  values: [metric.experimentMetricKey],
                },
              ]
            : [{ dimension: RAQIV2Dimension.Experiment, values: [experimentId] }],
        timeAxisBounds: 'disabled',
      },
      titleLabel: resultsMetricLabel(metric, translate),
      definitionTooltipKey: metricConfig.localizedDescription,
    };
  }, [experimentId, metric, resource, timeSpec, translate, useV2Metrics]);

  const chart = useMemo(() => {
    return isSRMDetected ? (
      <SingleChartCardContainer
        titleLabel={titleLabel}
        chartSummarySpecs={emptySummarySpec.totalSummaryTypes}
        abnormalState={{
          status: ChartAbnormalStatus.NoData,
          description: translate(
            translationKey('Message.NoData', TranslationNamespace.UniverseConfigAndExperimentation),
          ),
        }}>
        <div style={{ height: 360 }} />
      </SingleChartCardContainer>
    ) : (
      <RAQIV2GenericChart
        titleLabel={titleLabel}
        definitionTooltipKey={definitionTooltipKey}
        spec={chartSpec}
        chartKeyOrConfig={null}
        onSelectChartRegion={null}
        chartType={ChartType.Spline}
        summarySpec={emptySummarySpec}
        comparison={comparisonWithoutChip}
        displayOptions={displayOptions}
      />
    );
  }, [chartSpec, definitionTooltipKey, isSRMDetected, titleLabel, translate]);

  return (
    <>
      <Grid item minWidth={220}>
        <Autocomplete
          value={metric}
          disableClearable
          onChange={onValueChange}
          options={metrics}
          renderInput={renderInput}
          getOptionLabel={getOptionLabel}
          isOptionEqualToValue={isOptionEqualToValue}
          fullWidth
        />
      </Grid>
      <Grid item XSmall={12}>
        {chart}
      </Grid>
    </>
  );
};

export default ExperimentMetricsResultChart;
