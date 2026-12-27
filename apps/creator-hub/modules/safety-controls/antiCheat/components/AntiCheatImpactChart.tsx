import type { ComponentProps, FC, ReactNode } from 'react';
import { useCallback, useMemo, useState } from 'react';
import {
  ChartStyleMode,
  LineChart,
  OrderedChartColors,
  SeriesDataTypes,
  TabbedChartsCardContainer,
  type ChartColor,
  type SingleLineSeries,
} from '@rbx/analytics-ui';
import { RAQIV2MetricGranularity } from '@rbx/creator-analytics/configured';
import { useTranslation } from '@rbx/intl';
import type {
  FormattedText,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { useXAxisFormatter } from '@modules/charts-generic/charts/formatters/axisFormatters';
import useTimeSeriesChartTooltipFormatters from '@modules/charts-generic/charts/hooks/useTimeSeriesChartTooltipFormatters';
import useTimeSeriesChartYAxisConfig from '@modules/charts-generic/charts/hooks/useTimeSeriesChartYAxisConfig';
import { formatNumberWithSpec } from '@modules/charts-generic/charts/numberFormatters';
import type { TimeSeriesChartUnitSpec } from '@modules/charts-generic/charts/types/TimeSeriesTypes';
import {
  abbreviatedIntegerFormattingSpec,
  abbreviatedRobuxFormattingSpec,
  roughPercentageFormattingSpec,
} from '@modules/charts-generic/constants/analyticsNumberFormattingSpec';
import useLocale from '@modules/charts-generic/context/useLocale';
import XAxisGranularity from '@modules/charts-generic/enums/XAxisGranularity';
import genericChartStateToChartAbnormalState from '@modules/experience-analytics-shared/components/RAQIV2/genericChartStateToChartAbnormalState';
import { useUnifiedLoggerProvider } from '@modules/miscellaneous/hooks/UnifiedLoggerProvider';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { AntiCheatEvents, type AntiCheatView } from '../antiCheatConstants';
import type { AntiCheatTrustLevel, BlockedTrustLevels } from '../antiCheatTrustLevels';
import useAntiCheatTrustLevelLabels from '../hooks/useAntiCheatTrustLevelLabels';
import {
  AntiCheatImpactTab,
  buildAntiCheatImpactSeries,
  computeAntiCheatImpactKpis,
  type AntiCheatImpactSeriesKey,
} from '../impact/antiCheatImpact.calculations';
import type { AntiCheatImpactDay } from '../impact/antiCheatImpact.types';
import type { AntiCheatImpactDateWindow } from '../impact/antiCheatImpactDateRange';
import type { AntiCheatOperatingSystem } from '../impact/antiCheatImpactOperatingSystem';
import { useAntiCheatImpactQuery } from '../impact/useAntiCheatImpactQuery';
import AntiCheatImpactFootnote from './AntiCheatImpactFootnote';

type TabSpecs = ComponentProps<typeof TabbedChartsCardContainer<AntiCheatImpactTab>>['tabSpecs'];

const EMPTY_DAYS: AntiCheatImpactDay[] = [];

// Each series keeps the same palette color on every tab and as levels are left out. Left-out levels
// and the share tab's total aren't plotted, so palette order alone would shift colors between lines.
const SERIES_COLORS: Record<AntiCheatImpactSeriesKey, ChartColor> = {
  total: OrderedChartColors[0],
  full: OrderedChartColors[1],
  standard: OrderedChartColors[2],
  none: OrderedChartColors[3],
  unknown: OrderedChartColors[4],
};

const TAB_FORMATTING_SPECS = {
  [AntiCheatImpactTab.Dau]: abbreviatedIntegerFormattingSpec,
  [AntiCheatImpactTab.Share]: roughPercentageFormattingSpec,
  [AntiCheatImpactTab.Revenue]: abbreviatedRobuxFormattingSpec,
};

const X_AXIS_TYPE = { type: 'datetime' as const, granularity: XAxisGranularity.Day };

type AntiCheatImpactChartProps = {
  universeId: number;
  /** The levels left out of the chart and KPIs; both update as these change. */
  blockedTrustLevels: BlockedTrustLevels;
  dateWindow: AntiCheatImpactDateWindow;
  /** Only count players on these operating systems. Empty means every OS. */
  operatingSystems: readonly AntiCheatOperatingSystem[];
  view: AntiCheatView;
  /** A control shown next to the KPI tabs, such as the trust level dropdown. */
  chartControl?: ReactNode;
};

/**
 * "Contribution by trust level" chart card: three KPI tabs (average DAU, share of DAU, and 28-day
 * Robux of the levels left in), each switching the chart to the data it summarizes.
 */
const AntiCheatImpactChart: FC<AntiCheatImpactChartProps> = ({
  universeId,
  blockedTrustLevels,
  dateWindow,
  operatingSystems,
  view,
  chartControl,
}) => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const locale = useLocale();
  const { unifiedLogger } = useUnifiedLoggerProvider();
  const trustLevelLabels = useAntiCheatTrustLevelLabels();
  const [activeTab, setActiveTab] = useState(AntiCheatImpactTab.Dau);
  const impactQuery = useAntiCheatImpactQuery({
    universeId,
    startDate: dateWindow.startDate,
    endDate: dateWindow.endDate,
    operatingSystems,
  });
  const days = impactQuery.data ?? EMPTY_DAYS;

  const kpis = useMemo(
    () => computeAntiCheatImpactKpis(days, blockedTrustLevels),
    [blockedTrustLevels, days],
  );
  const seriesSpecs = useMemo(
    () => buildAntiCheatImpactSeries(days, blockedTrustLevels, activeTab),
    [activeTab, blockedTrustLevels, days],
  );

  const title = tPendingTranslation(
    'Contribution by trust level',
    'Title of the anti-cheat chart that breaks down daily players and Robux revenue by device trust level.',
    translationKey('Heading.ImpactByTrustLevel', TranslationNamespace.AntiCheat),
  );
  const titleTooltip = tPendingTranslation(
    'Daily players and Robux revenue from each device trust level you include.',
    'Tooltip on the “Contribution by trust level” chart title explaining what the chart shows.',
    translationKey('Description.ImpactByTrustLevelTooltip', TranslationNamespace.AntiCheat),
  );
  const tabLabels = useMemo(
    (): Record<AntiCheatImpactTab, FormattedText> => ({
      [AntiCheatImpactTab.Dau]: tPendingTranslation(
        'Avg. DAU',
        'Chart tab showing the average daily active users (DAU) from the included device trust levels. “Avg.” abbreviates average.',
        translationKey('Label.AvgDauAfterBlocking', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatImpactTab.Share]: tPendingTranslation(
        'Share of DAU',
        'Chart tab showing the percentage of all daily active users (DAU) that come from the included device trust levels.',
        translationKey('Label.ShareOfDauKept', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatImpactTab.Revenue]: tPendingTranslation(
        'Robux spent (28 days)',
        'Chart tab showing the Robux spent over the past 28 days by players on the included device trust levels.',
        translationKey('Label.EstRevenueImpact', TranslationNamespace.AntiCheat),
      ),
    }),
    [tPendingTranslation],
  );
  const totalDauLabel = tPendingTranslation(
    'Total DAU',
    'Chart line for the total daily active users left after removing the blocked device trust levels.',
    translationKey('Label.TotalDauSeries', TranslationNamespace.AntiCheat),
  );
  const totalRevenueLabel = tPendingTranslation(
    'Total revenue',
    'Chart line for the total daily Robux revenue left after removing the blocked device trust levels.',
    translationKey('Label.TotalRevenueSeries', TranslationNamespace.AntiCheat),
  );
  const footnote = tPendingTranslation(
    'Data refreshes daily.',
    'Note under the anti-cheat impact chart explaining how often its data is updated.',
    translationKey('Message.ImpactDauFootnote', TranslationNamespace.AntiCheat),
  );

  const getTrustLevelSeriesName = useCallback(
    (level: AntiCheatTrustLevel) =>
      tPendingTranslation(
        '{trustLevel} trust level',
        'Chart line for a device trust level. {trustLevel} is the trust level name, such as “Full”.',
        translationKey('Label.TrustLevelSeries', TranslationNamespace.AntiCheat),
        { trustLevel: trustLevelLabels[level].name },
      ),
    [tPendingTranslation, trustLevelLabels],
  );

  const totalLabel = activeTab === AntiCheatImpactTab.Revenue ? totalRevenueLabel : totalDauLabel;
  const series = useMemo(
    (): Array<SingleLineSeries<number, number>> =>
      seriesSpecs.map(({ key, dataPoints }) => ({
        id: key,
        name: key === 'total' ? totalLabel : getTrustLevelSeriesName(key),
        dataPoints,
        type: key === 'total' ? SeriesDataTypes.Total : SeriesDataTypes.Normal,
        color: SERIES_COLORS[key],
      })),
    [getTrustLevelSeriesName, seriesSpecs, totalLabel],
  );
  const chartData = useMemo(() => ({ series }), [series]);

  const unitSpec = useMemo(
    (): TimeSeriesChartUnitSpec => ({
      display: tabLabels[activeTab],
      formattingSpec: TAB_FORMATTING_SPECS[activeTab],
    }),
    [activeTab, tabLabels],
  );
  const timeAxisSpec = useMemo(
    () => ({ startDate: dateWindow.startDate, endDate: dateWindow.endDate }),
    [dateWindow.endDate, dateWindow.startDate],
  );
  const translationDependencies = useMemo(
    (): { locale: typeof locale; translate: TranslationKeyToFormattedText } => ({
      locale,
      translate,
    }),
    [locale, translate],
  );
  const xAxisFormatter = useXAxisFormatter(
    locale,
    RAQIV2MetricGranularity.OneDay,
    XAxisGranularity.Day,
    ChartStyleMode.Normal,
  );
  const tooltipFormatters = useTimeSeriesChartTooltipFormatters({
    chartUnitSpec: unitSpec,
    granularity: RAQIV2MetricGranularity.OneDay,
    series,
    timeAxisSpec,
  });
  const yAxisConfig = useTimeSeriesChartYAxisConfig({
    unitSpec,
    translationDependencies,
    enableMetricAwareYAxisFormatter: true,
  });
  const yAxisConfigs = useMemo(() => [yAxisConfig], [yAxisConfig]);

  const abnormalState = useMemo(
    () =>
      genericChartStateToChartAbnormalState({
        state: {
          isDataLoading: impactQuery.isPending,
          isResponseFailed: impactQuery.isError,
          isUserForbidden: false,
          error: impactQuery.error,
        },
        hasNoData: kpis === null,
        translate,
        tPendingTranslation,
      }),
    [
      impactQuery.error,
      impactQuery.isError,
      impactQuery.isPending,
      kpis,
      tPendingTranslation,
      translate,
    ],
  );

  const tabSpecs = useMemo((): TabSpecs => {
    const formatInteger = (value: number) =>
      formatNumberWithSpec(value, abbreviatedIntegerFormattingSpec, translationDependencies);

    return [
      {
        key: AntiCheatImpactTab.Dau,
        description: tabLabels[AntiCheatImpactTab.Dau],
        summaryValue: kpis ? formatInteger(kpis.avgDauAfterBlocking) : '',
        abnormalState,
      },
      {
        key: AntiCheatImpactTab.Share,
        description: tabLabels[AntiCheatImpactTab.Share],
        summaryValue: kpis
          ? formatNumberWithSpec(
              kpis.shareOfDauKept,
              roughPercentageFormattingSpec,
              translationDependencies,
            )
          : '',
        abnormalState,
      },
      {
        key: AntiCheatImpactTab.Revenue,
        description: tabLabels[AntiCheatImpactTab.Revenue],
        summaryValue: kpis ? formatInteger(kpis.avgRobuxAfterBlocking) : '',
        startSummaryIcon: 'icon-filled-robux',
        abnormalState,
      },
    ];
  }, [abnormalState, kpis, tabLabels, translationDependencies]);

  const handleActiveTabChanged = useCallback(
    (tab: AntiCheatImpactTab) => {
      setActiveTab(tab);
      unifiedLogger.logClickEvent({
        eventName: AntiCheatEvents.IMPACT_TAB_CLICK_EVENT,
        parameters: { universeId: universeId.toString(), view, tab },
      });
    },
    [unifiedLogger, universeId, view],
  );

  return (
    <TabbedChartsCardContainer
      titleLabel={title}
      titleTooltipLabel={titleTooltip}
      tabSpecs={tabSpecs}
      activeTabKey={activeTab}
      onActiveTabChanged={handleActiveTabChanged}
      chartControl={chartControl}
      footerContent={<AntiCheatImpactFootnote message={footnote} />}>
      <LineChart
        data={chartData}
        {...tooltipFormatters}
        xAxisFormatter={xAxisFormatter}
        xAxisType={X_AXIS_TYPE}
        yAxisConfigs={yAxisConfigs}
      />
    </TabbedChartsCardContainer>
  );
};

export default AntiCheatImpactChart;
