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
  TabbedChartsCardContainer,
  XAxisGranularity,
} from '@rbx/analytics-ui';
import {
  RAQIV2Dimension,
  RAQIV2DimensionDisplayConfig,
  RAQIV2MetricGranularity,
} from '@rbx/creator-analytics/configured';
import { Dropdown, Menu, MenuItem } from '@rbx/foundation-ui';
import type { TSystemBannerProps } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useXAxisFormatter } from '@modules/charts-generic/charts/formatters/axisFormatters';
import { useDownloadAction } from '@modules/charts-generic/charts/GenericChartExportButton';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import type { TExplicitTimeRangeSpec } from '@modules/charts-generic/charts/types/ChartTypes';
import useLocale from '@modules/charts-generic/context/useLocale';
import type { NonEmptyArray } from '@modules/charts-generic/types/NonEmptyArray';
import { getSingleDimensionBreakdownLabel } from '@modules/experience-analytics-shared/adapters/genericRAQIV2ChartAdapter';
import genericChartStateToChartAbnormalState from '@modules/experience-analytics-shared/components/RAQIV2/genericChartStateToChartAbnormalState';
import { useUniverseResource } from '@modules/experience-analytics-shared/hooks/useChartResourceProvider';
import useRAQIV2Request from '@modules/experience-analytics-shared/hooks/useRAQIV2Request';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import type { RAQIV2UIQueryRequest } from '@modules/experience-analytics-shared/types/RAQIV2UIQueryRequest';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { ValidExperimentVariantBase } from '../../api/validExperimentationTypes';
import { isHiddenSegmentValue } from '../constants/experimentSegmentation';
import type { ExportedLiftSeries } from '../utils/ExperimentLiftChartExporter';
import ExperimentLiftChartExporter from '../utils/ExperimentLiftChartExporter';
import { resultsMetricLiftMetric } from '../utils/liftMetric';
import type { LiftSignificance, VariantLiftSeries } from '../utils/liftTimeSeries';
import {
  getLiftSignificance,
  getLiftTimeSeries,
  getSegmentedLiftTimeSeries,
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
import { sortBySegmentOrder } from '../utils/sortBySegmentOrder';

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

// A line's id names what it shows, not its position, so a chart that is told to hide a line (a
// click on its legend entry) doesn't carry that over to a different line at the same position
// after the treatment, metric or segment dimension changes.
const treatmentLineId = (variantLabel: string) => `lift-treatment:${variantLabel}`;
const totalLineId = (variantLabel: string) => `lift-total:${variantLabel}`;
const segmentLineId = (variantLabel: string, segmentValue: string) =>
  `lift-segment:${variantLabel}:${segmentValue}`;

type ExperimentLiftChartProps = {
  experimentId: string;
  // The goal and learning metrics; the ones without a lift metric are left out.
  metrics: NonEmptyArray<ResultsMetric>;
  // Variants in display order; the baseline is the control.
  orderedVariants: ReadonlyArray<ValidExperimentVariantBase>;
  timeSpec: TExplicitTimeRangeSpec;
  isSRMDetected?: boolean;
  /**
   * The segmentation dimension the results are broken down by. With one, the chart shows one
   * treatment at a time, picked from tabs, as a line for the treatment's overall lift and a line
   * for its lift within each segment.
   */
  segmentDimension?: RAQIV2Dimension;
};

/** A line on the chart: a treatment's overall lift, or its lift within one segment. */
type LiftLine = { id: string; name: string; series: VariantLiftSeries };

/**
 * Each treatment's lift over the control, per day of the experiment, from the selected metric's
 * lift metric. A line is dashed where it isn't statistically significant, and its confidence
 * interval shows as a band while it is hovered. IXP results are cumulative from the start of the
 * experiment, so each day is the result as of that day, and the interval narrows as data comes in.
 *
 * Broken down by a segmentation dimension, it shows one treatment at a time, chosen from tabs, with
 * a line for the treatment's overall lift (Total) and a line for its lift within each segment.
 */
const ExperimentLiftChart: FC<ExperimentLiftChartProps> = ({
  experimentId,
  metrics,
  orderedVariants,
  timeSpec,
  isSRMDetected = false,
  segmentDimension,
}) => {
  const resource = useUniverseResource();
  const locale = useLocale();
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const translationDependencies = useRAQIV2TranslationDependencies();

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

  // The same lift query, also broken down by the segment dimension. It is only for the segment
  // lines: the treatment's overall line and tab summary come from the query above.
  const segmentedRequest: RAQIV2UIQueryRequest = useMemo(
    () => ({
      ...request,
      breakdown:
        segmentDimension === undefined
          ? request.breakdown
          : [...(request.breakdown ?? []), segmentDimension],
    }),
    [request, segmentDimension],
  );
  const {
    data: segmentedData,
    isDataLoading: isSegmentedDataLoading,
    isResponseFailed: isSegmentedResponseFailed,
  } = useRAQIV2Request(
    segmentedRequest,
    undefined,
    false,
    liftMetric !== undefined && !isSRMDetected && segmentDimension !== undefined,
  );
  // The request hook keeps the last response while a new request loads and after one fails, so it
  // can still be the previous metric's or dimension's. Only a settled, successful response is
  // read; otherwise the chart shows the overall lines alone.
  const segmentedValues =
    isSegmentedDataLoading || isSegmentedResponseFailed
      ? undefined
      : segmentedData?.response?.values;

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

  const [selectedTreatmentLabel, setSelectedTreatmentLabel] = useState<string>();
  const selectedTreatment =
    treatmentLabels.find((label) => label === selectedTreatmentLabel) ?? treatmentLabels[0];

  // Each segment of each treatment, as a line. Segments read like their names in the table and
  // are in the order the config gives the dimension, such as engagement level from "Inactive" up
  // to "High", whatever the language.
  const segmentLiftSeries = useMemo(() => {
    if (segmentDimension === undefined) {
      return [];
    }
    return sortBySegmentOrder(
      getSegmentedLiftTimeSeries(
        segmentedValues,
        experimentMetricKey,
        treatmentLabels,
        segmentDimension,
      )
        // Hidden values, like engagement level's "Inactive", get no line, as in the table.
        .filter(({ segmentValue }) => !isHiddenSegmentValue(segmentDimension, segmentValue))
        .map((series) => ({
          ...series,
          segmentLabel: getSingleDimensionBreakdownLabel(
            { dimension: segmentDimension, value: series.segmentValue },
            translationDependencies,
          ).name,
        })),
      segmentDimension,
    );
  }, [
    experimentMetricKey,
    segmentDimension,
    segmentedValues,
    translationDependencies,
    treatmentLabels,
  ]);

  const totalLabel = translate(translationKey('Label.Total', TranslationNamespace.Analytics));

  // The lines on the chart. Without a segmentation, each treatment's lift. With one, the selected
  // treatment's overall lift first, then its lift in each segment.
  const lines: LiftLine[] = useMemo(() => {
    if (segmentDimension === undefined) {
      return liftSeries.map((series) => ({
        id: treatmentLineId(series.variantLabel),
        name: series.variantLabel,
        series,
      }));
    }
    const total = liftSeries.find(({ variantLabel }) => variantLabel === selectedTreatment);
    return [
      ...(total ? [{ id: totalLineId(total.variantLabel), name: totalLabel, series: total }] : []),
      ...segmentLiftSeries
        .filter(({ variantLabel }) => variantLabel === selectedTreatment)
        .map((series) => ({
          id: segmentLineId(series.variantLabel, series.segmentValue),
          name: series.segmentLabel,
          series,
        })),
    ];
  }, [liftSeries, segmentDimension, segmentLiftSeries, selectedTreatment, totalLabel]);

  const chartData = useMemo(() => {
    const series: Array<SingleLineSeries<number, number>> = lines.map(
      ({ id, name, series: line }) => ({
        id,
        name,
        type: SeriesDataTypes.Normal,
        dataPoints: liftSeriesDataPoints(line),
        zones: liftSeriesZones(line),
        // The confidence interval, in the line's color, while the line is hovered.
        range: {
          name,
          displayOnHover: true,
          tags: [],
          ...liftSeriesBand(line),
        },
      }),
    );
    return { series };
  }, [lines]);

  // Each tooltip row reads, e.g., "+0.2% · Not significant".
  const formatLiftValue: SeriesValueForPointFormatter<number, number> = useCallback(
    ({ seriesId, x, y }) => {
      const index = lines.findIndex((line) => line.id === seriesId);
      const point = index === -1 ? undefined : liftPointAt(lines[index].series, x);
      if (!point) {
        return formatLift(y);
      }
      return `${formatLift(point.lift)} · ${significanceLabels[getLiftSignificance(point.status)]}`;
    },
    [formatLift, lines, significanceLabels],
  );
  // Only the hovered line shows its band, so only its row adds the interval on a second line, e.g.
  // "Confidence interval: -1% to 0%".
  const formatLiftDetail: SeriesDetailForPointFormatter<number, number> = useCallback(
    ({ seriesId, x, isHovered }) => {
      if (!isHovered) {
        return undefined;
      }
      const index = lines.findIndex((line) => line.id === seriesId);
      const point = index === -1 ? undefined : liftPointAt(lines[index].series, x);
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
    [formatInterval, lines, tPendingTranslation],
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
    // oxlint-disable-next-line typescript/no-unsafe-enum-assignment -- existing catalog enum boundary.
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
  // The file has every treatment's lines, not only the selected one's: a row per treatment, and,
  // when broken down, a row per segment with the overall lift as "Total".
  const exportedSeries: ExportedLiftSeries[] = useMemo(
    () =>
      segmentDimension === undefined
        ? liftSeries
        : treatmentLabels.flatMap((label) => [
            ...liftSeries
              .filter(({ variantLabel }) => variantLabel === label)
              .map((series) => ({ ...series, segmentLabel: totalLabel })),
            ...segmentLiftSeries.filter(({ variantLabel }) => variantLabel === label),
          ]),
    [liftSeries, segmentDimension, segmentLiftSeries, totalLabel, treatmentLabels],
  );
  const exporter = useMemo(
    () =>
      new ExperimentLiftChartExporter(titleLabel, exportedSeries, {
        variant: translate(
          translationKey(
            'Label.VariantName',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        ),
        segment:
          segmentDimension === undefined
            ? undefined
            : translate(RAQIV2DimensionDisplayConfig[segmentDimension].name),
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
    [
      exportedSeries,
      segmentDimension,
      significanceLabels,
      tPendingTranslation,
      titleLabel,
      translate,
    ],
  );
  const downloadAction = useDownloadAction({ kpiType: titleLabel, exporter });

  // What the chart shows in place of the lines, when there is something to say instead. The
  // segment lines are supplementary, so their request doesn't count: while it loads, or if it
  // fails, the overall lines and the tabs still show. `hasNoData` is about the lines it is asked
  // for, since each tab has its own treatment's.
  const getAbnormalState = useCallback(
    (hasNoData: boolean) => {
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
        hasNoData: !isDataLoading && hasNoData,
        translate,
        tPendingTranslation,
      });
    },
    [
      error,
      isDataLoading,
      isResponseFailed,
      isSRMDetected,
      isUserForbidden,
      liftMetric,
      tPendingTranslation,
      translate,
    ],
  );
  const abnormalState = useMemo(
    () => getAbnormalState(!liftSeries.some(({ points }) => points.length > 0)),
    [getAbnormalState, liftSeries],
  );

  // The overall lines still show when only the segment query fails, so say that the segments are
  // missing instead of leaving a lone Total line to look like the whole answer. It also covers a
  // forbidden response. Nothing is said while the overall lines are loading or have failed
  // themselves, as their own state already explains the chart.
  //
  // Known limitation: on the legacy request path (`isRaqiv2RequestQueryEnabled` off), `useApiRequest`
  // keeps `isResponseFailed` set until the next request settles, so after a failed dimension this
  // banner stays up while the next dimension loads. The react-query path keys its error state per
  // request and doesn't. It isn't handled here because the legacy path is going away soon.
  const segmentsBanner: TSystemBannerProps | undefined = useMemo(
    () =>
      segmentDimension !== undefined &&
      isSegmentedResponseFailed &&
      !isDataLoading &&
      !isResponseFailed &&
      !isSRMDetected
        ? {
            severity: 'Warning',
            title: translate(
              translationKey(
                'Label.ExperimentLiftChart.SegmentsFailedTitle',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            ),
            description: translate(
              translationKey(
                'Description.ExperimentLiftChart.SegmentsFailed',
                TranslationNamespace.UniverseConfigAndExperimentation,
              ),
            ),
          }
        : undefined,
    [
      isDataLoading,
      isResponseFailed,
      isSegmentedResponseFailed,
      isSRMDetected,
      segmentDimension,
      translate,
    ],
  );

  // With a segmentation, a tab for each treatment, with its overall lift as the summary.
  const noDataLabel = translate(translationKey('Label.NoData', TranslationNamespace.Analytics));
  const tabSpecs = useMemo(
    () =>
      treatmentLabels.map((label) => {
        const points = liftSeries.find(({ variantLabel }) => variantLabel === label)?.points ?? [];
        const latest = points.at(-1);
        return {
          key: label,
          description: label,
          summaryValue: latest ? formatLift(latest.lift) : noDataLabel,
          // A treatment without data says so on its own tab, whatever the other treatments have.
          abnormalState: getAbnormalState(points.length === 0),
          chartBanner: segmentsBanner,
        };
      }),
    [formatLift, getAbnormalState, liftSeries, noDataLabel, segmentsBanner, treatmentLabels],
  );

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

  // What the card looks like with and without tabs. The card components are memoized, so these are
  // kept stable across renders in which their inputs don't change.
  const footerContent = useMemo(
    () => (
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
    ),
    [tPendingTranslation],
  );
  const cardProps = useMemo(
    () => ({
      titleLabel,
      titleTooltipLabel: tPendingTranslation(
        "Each treatment's change from the control, as a percentage of the control's value. A dashed line isn't statistically significant yet. Hover over a line to see its confidence interval.",
        'Tooltip on the experiment lift chart title explaining what the chart shows.',
        translationKey(
          'Description.ExperimentLiftChart',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      downloadAction: exporter.hasEmptyData ? undefined : downloadAction,
      footerContent,
    }),
    [downloadAction, exporter, footerContent, tPendingTranslation, titleLabel],
  );
  // The tabbed card, used when broken down by a segment, has no subtitle line.
  const subtitleLabel = tPendingTranslation(
    'Lift over time with confidence band',
    'Subtitle under the experiment lift chart title.',
    translationKey(
      'Label.ExperimentLiftChart.Subtitle',
      TranslationNamespace.UniverseConfigAndExperimentation,
    ),
  );
  const chart = useMemo(
    () => (
      <LineChart
        data={chartData}
        tooltipFormatters={tooltipFormatters}
        xAxisFormatter={xAxisFormatter}
        xAxisType={xAxisType}
        yAxisConfigs={yAxisConfigs}
      />
    ),
    [chartData, tooltipFormatters, xAxisFormatter, yAxisConfigs],
  );

  return (
    <div className='flex flex-col gap-medium'>
      {/* The metric selector sits above the chart card, as in the design. */}
      <div className='self-start min-width-[220px]'>{metricSelector}</div>
      {selectedTreatment !== undefined && segmentDimension !== undefined ? (
        <TabbedChartsCardContainer
          {...cardProps}
          tabSpecs={tabSpecs}
          activeTabKey={selectedTreatment}
          onActiveTabChanged={setSelectedTreatmentLabel}>
          {chart}
        </TabbedChartsCardContainer>
      ) : (
        <SingleChartCardContainer
          {...cardProps}
          subtitleLabel={subtitleLabel}
          chartSummarySpecs={chartSummarySpecs}
          abnormalState={abnormalState}>
          {chart}
        </SingleChartCardContainer>
      )}
    </div>
  );
};

export default ExperimentLiftChart;
