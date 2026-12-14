import type { FC } from 'react';
import { useMemo } from 'react';
import {
  ChartLegendSwatch,
  ColumnChart,
  ChartStyleMode,
  SeriesDataTypes,
  SingleChartCardContainer,
} from '@rbx/analytics-ui';
import { RAQIV2Dimension } from '@rbx/creator-analytics/configured';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import {
  type NumericChartSummaryItemSpec,
  SummaryValueType,
} from '@modules/charts-generic/charts/ChartSummaryItem';
import { useXAxisFormatter } from '@modules/charts-generic/charts/formatters/axisFormatters';
import useChartSummarySpecs from '@modules/charts-generic/charts/hooks/useChartSummarySpecs';
import useTimeSeriesChartTooltipFormatters from '@modules/charts-generic/charts/hooks/useTimeSeriesChartTooltipFormatters';
import useTimeSeriesChartYAxisConfig from '@modules/charts-generic/charts/hooks/useTimeSeriesChartYAxisConfig';
import { integerFormattingSpec } from '@modules/charts-generic/constants/analyticsNumberFormattingSpec';
import useLocale from '@modules/charts-generic/context/useLocale';
import ChartSummaryType from '@modules/charts-generic/enums/ChartSummaryType';
import getDimensionRenderer from '@modules/experience-analytics-shared/components/getDimensionRenderer';
import genericChartStateToChartAbnormalState from '@modules/experience-analytics-shared/components/RAQIV2/genericChartStateToChartAbnormalState';
import useExperienceAnalyticsCurrentXAxisGranularity from '@modules/experience-analytics-shared/context/useExperienceAnalyticsCurrentXAxisGranularity';
import useMetricAwareYAxisFormatterEnabled from '@modules/experience-analytics-shared/hooks/useMetricAwareYAxisFormatterEnabled';
import useRAQIV2TranslationDependencies from '@modules/experience-analytics-shared/hooks/useRAQIV2TranslationDependencies';
import useTimeAxisSpecFromChartContext from '@modules/experience-analytics-shared/hooks/useTimeAxisSpecFromChartContext';
import type RAQIV2ChartContext from '@modules/experience-analytics-shared/types/RAQIV2ChartContext';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useStartPlaceJoins from '../../hooks/useStartPlaceJoins';
import { StartPlaceFallbackColors, getRoutedPlaceFallbacks } from '../../utils/startPlaceChartData';

const ColumnChartHeight = 220;

const OutcomeRenderer = getDimensionRenderer(RAQIV2Dimension.StartPlaceOverrideOutcome);

type SavedPlaceFallbackCardProps = {
  chartContext: RAQIV2ChartContext;
};

const SavedPlaceFallbackCard: FC<SavedPlaceFallbackCardProps> = ({ chartContext }) => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { translate, tPendingTranslation } = translationDependencies;
  const { spec, series, timestamps, unit, chartState, onChartDependencyStatus } =
    useStartPlaceJoins(chartContext, RAQIV2Dimension.StartPlaceOverrideOutcome);
  const { reasons, joinsWithRoutedPlace, fallbacks } = useMemo(
    () => getRoutedPlaceFallbacks(series, timestamps),
    [series, timestamps],
  );

  const summary: NumericChartSummaryItemSpec[] = useMemo(
    () => [
      {
        summaryValueType: SummaryValueType.Numeric,
        summaryType: ChartSummaryType.Total,
        value: fallbacks,
        formattingSpec: integerFormattingSpec,
        correspondingBreakdowns: [],
      },
    ],
    [fallbacks],
  );
  const chartSummarySpecs = useChartSummarySpecs(summary);

  const abnormalState = useMemo(
    () =>
      genericChartStateToChartAbnormalState({
        state: chartState,
        hasNoData: joinsWithRoutedPlace === 0,
        translate,
        tPendingTranslation,
      }),
    [chartState, joinsWithRoutedPlace, tPendingTranslation, translate],
  );

  const legend = useMemo(
    () =>
      StartPlaceFallbackColors.map(({ outcome, color }) => ({
        outcome,
        color,
        label: OutcomeRenderer.getBreakdownValueName({ value: outcome }, translationDependencies),
      })),
    [translationDependencies],
  );

  // Highcharts stacks the first series on top, so the first reason in the legend goes last.
  const columnData = useMemo(
    () => ({
      series: reasons.toReversed().map(({ outcome, color, dataPoints }) => ({
        name: OutcomeRenderer.getBreakdownValueName({ value: outcome }, translationDependencies),
        dataPoints,
        type: SeriesDataTypes.Normal as const,
        color,
      })),
    }),
    [reasons, translationDependencies],
  );

  const locale = useLocale();
  const xAxisGranularity = useExperienceAnalyticsCurrentXAxisGranularity();
  const xAxisFormatter = useXAxisFormatter(
    locale,
    spec.granularity,
    xAxisGranularity,
    ChartStyleMode.Normal,
  );
  const xAxisType = useMemo(
    () => ({ type: 'datetime', granularity: xAxisGranularity }) as const,
    [xAxisGranularity],
  );
  const timeAxisSpec = useTimeAxisSpecFromChartContext({ chartContext: spec });
  const xAxisBounds: [number, number] | undefined = useMemo(
    () =>
      spec.timeAxisBounds !== 'disabled'
        ? [timeAxisSpec.startDate.getTime(), timeAxisSpec.endDate.getTime()]
        : undefined,
    [spec.timeAxisBounds, timeAxisSpec.endDate, timeAxisSpec.startDate],
  );
  const { tooltipFormatters } = useTimeSeriesChartTooltipFormatters({
    chartUnitSpec: unit,
    granularity: spec.granularity,
    timeAxisSpec,
    series: columnData.series,
  });
  const enableMetricAwareYAxisFormatter = useMetricAwareYAxisFormatterEnabled();
  const yAxisConfig = useTimeSeriesChartYAxisConfig({
    unitSpec: unit,
    translationDependencies,
    enableMetricAwareYAxisFormatter,
  });

  return (
    <SingleChartCardContainer
      titleLabel={tPendingTranslation(
        "Couldn't start in the routed place",
        "Title of the Player Routing analytics chart of joins where the player couldn't start in the place Player Routing picked for them",
        translationKey(
          'Label.StartPlaceCouldNotStartInRoutedPlace',
          TranslationNamespace.Matchmaking,
        ),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
      titleTooltipLabel={tPendingTranslation(
        "Joins where the player couldn't start in the place Player Routing picked for them, so they started in the place they originally requested instead, by reason.",
        "Tooltip for the Couldn't start in the routed place chart on the Player Routing analytics page",
        translationKey(
          'Description.StartPlaceCouldNotStartInRoutedPlace',
          TranslationNamespace.Matchmaking,
        ),
        undefined,
        { fallbackToEnglishWhenMissing: true },
      )}
      chartSummarySpecs={chartSummarySpecs}
      abnormalState={abnormalState}
      fillHeight>
      <ColumnChart
        data={columnData}
        tooltipFormatters={tooltipFormatters}
        xAxisFormatter={xAxisFormatter}
        xAxisType={xAxisType}
        xAxisBounds={xAxisBounds}
        yAxisConfig={yAxisConfig}
        height={ColumnChartHeight}
        stacking
        // The built-in legend would take its space from the chart's fixed height and list the
        // reasons in reverse order, so the card draws its own below in two columns. Temporary
        // until the built-in legend can: WEBMATCH-8180.
        forceHideLegends
        // Selecting a region would switch the page to a custom date range, which this page doesn't offer.
        disableZoom
        onChartDependencyStatus={onChartDependencyStatus}
      />
      {abnormalState ? null : (
        <div className='grid [grid-template-columns:repeat(2,minmax(0,1fr))] gap-x-xlarge gap-y-small padding-top-large padding-x-small'>
          {legend.map(({ outcome, color, label }) => (
            <div key={outcome} className='flex items-center gap-small min-width-0'>
              <ChartLegendSwatch color={color} />
              <span className='text-body-medium content-default'>{label}</span>
            </div>
          ))}
        </div>
      )}
    </SingleChartCardContainer>
  );
};

export default SavedPlaceFallbackCard;
