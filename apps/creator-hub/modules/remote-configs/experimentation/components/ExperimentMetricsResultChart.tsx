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
import { resultsMetricKey, resultsMetricRaqiMetric } from '../utils/resultsMetric';

// Do not display chart summaries
const emptySummarySpec = {
  totalSummaryTypes: [],
  perBreakdownSummaryTypes: [],
  aggregatedBreakdownSummaryTypes: [],
};
const comparisonWithoutChip = { chip: false } as const;

type ExperimentMetricsResultChartProps = {
  experimentId: string;
  metrics: NonEmptyArray<ResultsMetric>;
  timeSpec: TExplicitTimeRangeSpec;
  isSRMDetected?: boolean;
};

const ExperimentMetricsResultChart: FC<ExperimentMetricsResultChartProps> = ({
  experimentId,
  metrics,
  timeSpec,
  isSRMDetected,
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
    (option: ResultsMetric) =>
      option.type === 'custom'
        ? option.name
        : translate(getAnalyticsMetricDisplayConfig(resultsMetricRaqiMetric(option)).localizedName),
    [translate],
  );
  const isOptionEqualToValue = useCallback(
    (option: ResultsMetric, value: ResultsMetric) =>
      resultsMetricKey(option) === resultsMetricKey(value),
    [],
  );

  const {
    chartSpec,
    titleKey,
    titleLabel,
    definitionTooltipKey,
  }: {
    chartSpec: RAQIV2ChartSpec;
    titleKey: TranslationKey;
    // Custom metrics have no per-metric translation key; their creator-given
    // name overrides the title instead.
    titleLabel: string | undefined;
    definitionTooltipKey: TranslationKey;
  } = useMemo(() => {
    const raqiMetric = resultsMetricRaqiMetric(metric);
    const metricConfig = getAnalyticsMetricDisplayConfig(raqiMetric);
    return {
      chartSpec: {
        resource,
        timeSpec,
        metric: raqiMetric,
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
      titleKey: translationKey(
        `Title.Chart.${raqiMetric}`,
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
      titleLabel: metric.type === 'custom' ? metric.name : undefined,
      definitionTooltipKey: metricConfig.localizedDescription,
    };
  }, [experimentId, metric, resource, timeSpec]);

  const chart = useMemo(() => {
    return isSRMDetected ? (
      <SingleChartCardContainer
        titleLabel={titleLabel ?? translate(titleKey)}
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
        titleKey={titleKey}
        titleLabel={titleLabel}
        definitionTooltipKey={definitionTooltipKey}
        spec={chartSpec}
        chartKeyOrConfig={null}
        onSelectChartRegion={null}
        chartType={ChartType.Spline}
        summarySpec={emptySummarySpec}
        comparison={comparisonWithoutChip}
        displayOptions={{ hideTotalSeriesInChart: true }}
      />
    );
  }, [chartSpec, definitionTooltipKey, isSRMDetected, titleKey, titleLabel, translate]);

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
