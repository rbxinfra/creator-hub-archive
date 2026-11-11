import type { FC } from 'react';
import { useCallback, useMemo, useState } from 'react';
import type {
  SeriesDetailForPointFormatter,
  SeriesValueForPointFormatter,
  SingleLineSeries,
  YAxisConfig,
} from '@rbx/analytics-ui';
import {
  ChartAbnormalStatus,
  ChartStyleMode,
  LineChart,
  SeriesDataTypes,
  SingleChartCardContainer,
  XAxisGranularity,
} from '@rbx/analytics-ui';
import { RAQIV2Dimension, RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useXAxisFormatter } from '@modules/charts-generic/charts/formatters/axisFormatters';
import { useDownloadAction } from '@modules/charts-generic/charts/GenericChartExportButton';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import useLocale from '@modules/charts-generic/context/useLocale';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import genericChartStateToChartAbnormalState from '@modules/experience-analytics-shared/components/RAQIV2/genericChartStateToChartAbnormalState';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import type { RAQIV2UIQueryRequest } from '@modules/experience-analytics-shared/types/RAQIV2UIQueryRequest';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ValidExperimentVariantBase } from '../../api/validExperimentationTypes';
import ExperimentLiftChartExporter from '../utils/ExperimentLiftChartExporter';
import { resultsMetricLiftMetric } from '../utils/liftMetric';
import type { LiftSignificance } from '../utils/liftTimeSeries';
import {
  getLiftSignificance,
  getLiftTimeSeries,
  liftPointAt,
  liftSeriesBand,
  liftSeriesDataPoints,
  liftSeriesZones,
} from '../utils/liftTimeSeries';
import type { ResultsMetric } from '../utils/resultsMetric';
import {
  resultsMetricExperimentMetricKey,
  resultsMetricKey,
  resultsMetricLabel,
  resultsMetricRaqiMetric,
} from '../utils/resultsMetric';

const xAxisType = { type: 'datetime', granularity: XAxisGranularity.Day } as const;
// Keeps a few percent visible on both sides of the 0% line when every lift is small.
const yAxisSoftBound = 0.02;

const percentSpec = {
  abbreviate: false,
  numberFormatOptions: {
    maximumFractionDigits: 1,
    style: 'percent',
    signDisplay: 'exceptZero',
  },
} as const;
// A lift always shows one decimal, e.g. +17.0%, in the tooltip and the header.
const liftPercentSpec = {
  abbreviate: false,
  numberFormatOptions: {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    style: 'percent',
    signDisplay: 'exceptZero',
  },
} as const;
// Confidence interval bounds are whole percents, e.g. (-1% to +35%).
const intervalPercentSpec = {
  abbreviate: false,
  numberFormatOptions: {
    maximumFractionDigits: 0,
    style: 'percent',
    signDisplay: 'exceptZero',
  },
} as const;

const liftSeriesId = (index: number) => `lift-${index}`;

type ExperimentLiftChartProps = {
  experimentId: string;
  // The goal and learning metrics; the ones without a lift metric are left out.
  metrics: NonEmptyArray<ResultsMetric>;
  // Variants in display order; the baseline is the control.
  orderedVariants: ReadonlyArray<ValidExperimentVariantBase>;
  timeSpec: TExplicitTimeRangeSpec;
  isSRMDetected?: boolean;
};

/**
 * Each treatment's lift over the control, per day of the experiment, from the selected metric's
 * lift metric. A line is dashed where it isn't statistically significant, and its confidence
 * interval shows as a band while it is hovered. IXP results are cumulative from the start of the
 * experiment, so each day is the result as of that day, and the interval narrows as data comes in.
 */
const ExperimentLiftChart: FC<ExperimentLiftChartProps> = ({
  experimentId,
  metrics,
  orderedVariants,
  timeSpec,
  isSRMDetected = false,
}) => {
  const resource = useUniverseResource();
  const locale = useLocale();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  const liftMetrics = useMemo(
    () => metrics.filter((metric) => resultsMetricLiftMetric(metric) !== undefined),
    [metrics],
  );
  const [selectedKey, setSelectedKey] = useState(() => resultsMetricKey(metrics[0]));
  const metric =
    liftMetrics.find((candidate) => resultsMetricKey(candidate) === selectedKey) ??
    liftMetrics[0] ??
    metrics[0];
  const liftMetric = resultsMetricLiftMetric(metric);
  const experimentMetricKey = resultsMetricExperimentMetricKey(metric);

  const request: RAQIV2UIQueryRequest = useMemo(
    () => ({
      resource,
      timeSpec,
      // Without a lift metric nothing is fetched, and the chart shows no data.
      metric: liftMetric ?? resultsMetricRaqiMetric(metric),
      granularity: RAQIV2MetricGranularity.OneDay,
      // A custom metric's key filter needs its breakdown too.
      breakdown:
        experimentMetricKey === undefined
          ? [RAQIV2Dimension.ExperimentVariant, RAQIV2Dimension.MetricResultType]
          : [
              RAQIV2Dimension.ExperimentMetricKey,
              RAQIV2Dimension.ExperimentVariant,
              RAQIV2Dimension.MetricResultType,
            ],
      filter:
        experimentMetricKey === undefined
          ? [{ dimension: RAQIV2Dimension.Experiment, values: [experimentId] }]
          : [
              { dimension: RAQIV2Dimension.Experiment, values: [experimentId] },
              { dimension: RAQIV2Dimension.ExperimentMetricKey, values: [experimentMetricKey] },
            ],
    }),
    [experimentId, experimentMetricKey, liftMetric, metric, resource, timeSpec],
  );
  const { data, isDataLoading, isResponseFailed, isUserForbidden, error } = useRAQIV2Request(
    request,
    undefined,
    false,
    liftMetric !== undefined && !isSRMDetected,
  );

  const controlLabel =
    orderedVariants.find(({ isBaseline }) => isBaseline)?.label ??
    tPendingTranslation(
      'Control',
      'Legend entry for the control on the experiment lift chart, whose lift is 0%.',
      translationKey(
        'Label.ExperimentLiftChart.Control',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    );
  const treatmentLabels = useMemo(
    () => orderedVariants.filter(({ isBaseline }) => !isBaseline).map(({ label }) => label),
    [orderedVariants],
  );
  const liftSeries = useMemo(
    () => getLiftTimeSeries(data?.response?.values, experimentMetricKey, treatmentLabels),
    [data, experimentMetricKey, treatmentLabels],
  );

  const formatPercent = useCallback(
    (value: number) => formatNumberWithSpec(value, percentSpec, { locale, translate }),
    [locale, translate],
  );
  const formatLift = useCallback(
    (value: number) => formatNumberWithSpec(value, liftPercentSpec, { locale, translate }),
    [locale, translate],
  );
  const formatInterval = useCallback(
    (value: number) => formatNumberWithSpec(value, intervalPercentSpec, { locale, translate }),
    [locale, translate],
  );
  const significanceLabels: Record<LiftSignificance, string> = useMemo(
    () => ({
      significant: tPendingTranslation(
        'Significant',
        'Experiment lift chart tooltip: the treatment differs from the control.',
        translationKey(
          'Label.ExperimentLiftChart.Significant',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      notSignificant: tPendingTranslation(
        'Not significant',
        "Experiment lift chart tooltip: the treatment isn't shown to differ from the control.",
        translationKey(
          'Label.ExperimentLiftChart.NotSignificant',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      insufficientSampleSize: tPendingTranslation(
        'Not enough data yet',
        'Experiment lift chart tooltip: too few users so far to test the treatment.',
        translationKey(
          'Label.ExperimentLiftChart.InsufficientSampleSize',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    }),
    [tPendingTranslation],
  );

  const chartData = useMemo(() => {
    const series: Array<SingleLineSeries<number, number>> = liftSeries.map((variant, index) => ({
      id: liftSeriesId(index),
      name: variant.variantLabel,
      type: SeriesDataTypes.Normal,
      dataPoints: liftSeriesDataPoints(variant),
      zones: liftSeriesZones(variant),
      // The confidence interval, in the line's color, while the line is hovered.
      range: {
        name: variant.variantLabel,
        displayOnHover: true,
        tags: [],
        ...liftSeriesBand(variant),
      },
    }));
    return { series };
  }, [liftSeries]);

  // Each tooltip row reads, e.g., "+0.2% · Not significant".
  const formatLiftValue: SeriesValueForPointFormatter<number, number> = useCallback(
    ({ seriesId, x, y }) => {
      const index = liftSeries.findIndex((_, idx) => liftSeriesId(idx) === seriesId);
      const point = index === -1 ? undefined : liftPointAt(liftSeries[index], x);
      if (!point) {
        return formatLift(y);
      }
      return `${formatLift(point.lift)} · ${significanceLabels[getLiftSignificance(point.status)]}`;
    },
    [formatLift, liftSeries, significanceLabels],
  );
  // Only the hovered line shows its band, so only its row adds the interval on a second line, e.g.
  // "Confidence interval: -1% to 0%".
  const formatLiftDetail: SeriesDetailForPointFormatter<number, number> = useCallback(
    ({ seriesId, x, isHovered }) => {
      if (!isHovered) {
        return undefined;
      }
      const index = liftSeries.findIndex((_, idx) => liftSeriesId(idx) === seriesId);
      const point = index === -1 ? undefined : liftPointAt(liftSeries[index], x);
      if (!point || point.ciLower === null || point.ciUpper === null) {
        return undefined;
      }
      return tPendingTranslation(
        'Confidence interval: {lower} to {upper}',
        'Experiment lift chart tooltip: the hovered treatment\'s confidence interval, on a second line under its lift, for example "Confidence interval: -1% to 0%".',
        translationKey(
          'Label.ExperimentLiftChart.ConfidenceIntervalDetail',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { lower: formatInterval(point.ciLower), upper: formatInterval(point.ciUpper) },
      );
    },
    [formatInterval, liftSeries, tPendingTranslation],
  );
  const tooltipFormatters = useMemo(
    () => ({
      formatSeriesKeyForPoint: ({ seriesName }: { seriesName: string }) => seriesName,
      formatSeriesValueForPoint: formatLiftValue,
      formatSeriesDetailForPoint: formatLiftDetail,
      // Daily points are at UTC midnight, so format them in UTC, as the x-axis does. In local time,
      // viewers west of UTC would see the day before.
      formatXForPoint: (x: number | string) =>
        new Date(x).toLocaleDateString(locale, {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        }),
    }),
    [formatLiftDetail, formatLiftValue, locale],
  );
  const yAxisConfigs: YAxisConfig[] = useMemo(
    () => [
      {
        yAxisFormatter: ({ value }) => formatPercent(Number(value)),
        // The lines are relative to the control, which is the 0% line.
        plotLines: [{ value: 0, width: 2, legendName: controlLabel }],
        softMin: -yAxisSoftBound,
        softMax: yAxisSoftBound,
      },
    ],
    [controlLabel, formatPercent],
  );
  const xAxisFormatter = useXAxisFormatter(
    locale,
    RAQIV2MetricGranularity.OneDay,
    XAxisGranularity.Day,
    ChartStyleMode.Normal,
  );

  // Each treatment's latest lift, as a chip in the header.
  const chartSummarySpecs = useMemo(
    () =>
      liftSeries.flatMap(({ variantLabel, points }) => {
        const latest = points.at(-1);
        return latest
          ? [
              {
                key: variantLabel,
                summaryValue: formatLift(latest.lift),
                description: variantLabel,
              },
            ]
          : [];
      }),
    [formatLift, liftSeries],
  );

  const titleLabel = resultsMetricLabel(metric, translate);
  const exporter = useMemo(
    () =>
      new ExperimentLiftChartExporter(titleLabel, liftSeries, {
        variant: translate(
          translationKey(
            'Label.VariantName',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
        date: translate(translationKey('Label.Date', TranslationNamespace.Analytics)),
        lift: tPendingTranslation(
          'Lift vs control',
          'Experiment lift chart CSV column: the treatment lift over the control.',
          translationKey(
            'Label.ExperimentLiftChart.Lift',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
        ciLower: tPendingTranslation(
          'Confidence interval lower bound',
          'Experiment lift chart CSV column: the lower bound of the lift confidence interval.',
          translationKey(
            'Label.ExperimentLiftChart.ConfidenceIntervalLower',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
        ciUpper: tPendingTranslation(
          'Confidence interval upper bound',
          'Experiment lift chart CSV column: the upper bound of the lift confidence interval.',
          translationKey(
            'Label.ExperimentLiftChart.ConfidenceIntervalUpper',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
        significance: tPendingTranslation(
          'Significance',
          'Experiment lift chart CSV column: whether the lift is statistically significant.',
          translationKey(
            'Label.ExperimentLiftChart.Significance',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
        significanceValues: significanceLabels,
      }),
    [liftSeries, significanceLabels, tPendingTranslation, titleLabel, translate],
  );
  const downloadAction = useDownloadAction({ kpiType: titleLabel, exporter });

  const abnormalState = useMemo(() => {
    if (isSRMDetected || !liftMetric) {
      return {
        status: ChartAbnormalStatus.NoData,
        description: translate(
          translationKey('Message.NoData', TranslationNamespace.UniverseConfigAndExperimentation),
        ),
      };
    }
    return genericChartStateToChartAbnormalState({
      state: { isDataLoading, isResponseFailed, isUserForbidden, error },
      hasNoData: !isDataLoading && exporter.hasEmptyData,
      translate,
      tPendingTranslation,
    });
  }, [
    error,
    exporter.hasEmptyData,
    isDataLoading,
    isResponseFailed,
    isSRMDetected,
    isUserForbidden,
    liftMetric,
    tPendingTranslation,
    translate,
  ]);

  const metricLabel = translate(
    translationKey('Label.Metric', TranslationNamespace.UniverseConfigAndExperimentation),
  );
  const metricSelector = (
    <Dropdown
      size='Medium'
      label={metricLabel}
      placeholder={metricLabel}
      value={resultsMetricKey(metric)}
      onValueChange={setSelectedKey}>
      <Menu>
        {liftMetrics.map((option) => (
          <MenuItem
            key={resultsMetricKey(option)}
            value={resultsMetricKey(option)}
            title={resultsMetricLabel(option, translate)}
          />
        ))}
      </Menu>
    </Dropdown>
  );

  return (
    <div className='flex flex-col gap-medium'>
      {/* The metric selector sits above the chart card, as in the design. */}
      <div className='self-start min-width-[220px]'>{metricSelector}</div>
      <SingleChartCardContainer
        titleLabel={titleLabel}
        titleTooltipLabel={tPendingTranslation(
          "Each treatment's change from the control, as a percentage of the control's value. A dashed line isn't statistically significant yet. Hover over a line to see its confidence interval.",
          'Tooltip on the experiment lift chart title explaining what the chart shows.',
          translationKey(
            'Description.ExperimentLiftChart',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )}
        chartSummarySpecs={chartSummarySpecs}
        subtitleLabel={tPendingTranslation(
          'Lift over time with confidence band',
          'Subtitle under the experiment lift chart title.',
          translationKey(
            'Label.ExperimentLiftChart.Subtitle',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        )}
        downloadAction={exporter.hasEmptyData ? undefined : downloadAction}
        abnormalState={abnormalState}
        footerContent={
          <span className='text-body-small content-default'>
            {tPendingTranslation(
              "Dashed lines aren't statistically significant yet.",
              'Footnote under the experiment lift chart explaining dashed lines.',
              translationKey(
                'Description.ExperimentLiftChart.DashedLines',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            )}
          </span>
        }>
        <LineChart
          data={chartData}
          tooltipFormatters={tooltipFormatters}
          xAxisFormatter={xAxisFormatter}
          xAxisType={xAxisType}
          yAxisConfigs={yAxisConfigs}
        />
      </SingleChartCardContainer>
    </div>
  );
};

export default ExperimentLiftChart;
