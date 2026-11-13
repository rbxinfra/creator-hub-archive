'use memo';

import { type FC, type ReactElement, type ReactNode, useMemo } from 'react';
import { ChartStyleMode } from '@rbx/analytics-ui';
import type { RAQIV2DateRangeType } from '@rbx/creator-hub-analytics-config';
import { Icon } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { FormattedText } from '@modules/analytics-translations/types';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import {
  brandUntranslatableText,
  translationKey,
} from '@modules/analytics-translations/wrapperFunctions';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  isChartConfiguratorSupportedChartType,
  type ChartConfiguratorChartType,
} from '../../chartConfigurator/ChartConfiguratorChartTypes';
import type { TChartConfiguratorMetrics } from '../../chartConfigurator/chartConfiguratorMetricsConfig';
import type { ControlledChartConfiguratorGranularitySelection } from '../../chartConfigurator/controlledChartConfiguratorState';
import {
  getBaseMetricFromL7,
  isPureL7SmoothingComputedMetric,
} from '../../chartConfigurator/l7MetricMapping';
import type {
  ComparisonCustomStartDateValue,
  ComparisonOffsetValue,
} from '../../chartConfigurator/overlayUrlParams';
import getAnalyticsMetricDisplayConfig from '../../constants/AnalyticsMetricDisplayConfig';
import type { AnalyticsTableConfig } from '../../constants/RAQIV2PredefinedTableConfig';
import type { BenchmarkOverlayType } from '../../hooks/useAnalyticsBenchmarks';
import useRAQIV2TranslationDependencies from '../../hooks/useRAQIV2TranslationDependencies';
import { isComputedMetric } from '../../types/ComputedMetric';
import type GenericRAQIV2ChartProps from '../../types/GenericRAQIV2ChartProps';
import { ChartOverlay, type ChartOverlays } from '../../types/RAQIV2ChartSpec';
import type RAQIV2ChartSpec from '../../types/RAQIV2ChartSpec';
import { RAQIV2SpecialLayoutType } from '../../types/RAQIV2SpecialLayoutConfig';
import type RAQIV2TableContext from '../../types/RAQIV2TableContext';
import { ChartActionsProvider, type ChartActionsPolicy } from '../RAQIV2/ChartActionsContext';
import GenericAnalyticsLayoutItem from '../RAQIV2/layout/GenericAnalyticsLayoutItem';
import RAQIV2GenericChart from '../RAQIV2/RAQIV2GenericChart';
import AnalyticsConfigTable from '../RAQIV2/table/AnalyticsConfigTable';
import ChartConfiguratorEmptyChartState from './ChartConfiguratorEmptyChartState';
import type { OverlayOption } from './ChartConfiguratorOverlaysControl';
import {
  formatSmoothingChartTitleLabel,
  resolveChartConfiguratorPreviewTitleLabel,
} from './chartConfiguratorPreviewTitle';
import ChartConfiguratorDateRangeControl from './components/ChartConfiguratorDateRangeControl';
import styles from './ChartConfiguratorPreview.module.css';

export type ChartConfiguratorPreviewChartOptions = Partial<
  Pick<
    GenericRAQIV2ChartProps,
    | 'chartHeight'
    | 'chartConfig'
    | 'chartLocation'
    | 'definitionTooltipKey'
    | 'onChartDataUpdated'
    | 'onSelectChartRegion'
    | 'quotaConfig'
    | 'titleKey'
  >
> & {
  readonly actionsPolicy?: ChartActionsPolicy;
};

export type ChartConfiguratorPreviewTableOptions =
  | {
      readonly config: AnalyticsTableConfig;
      readonly context: RAQIV2TableContext;
      readonly onExporterReady?: (
        getExporter:
          | (() => import('@modules/charts-generic/charts/exporters/GenericCsvExporter').default)
          | null,
      ) => void;
      /** Present only when this preview is being edited. */
      readonly onMetricColumnOrderChange?: (columnKeys: readonly string[]) => void;
      readonly renderEmptyState?: never;
    }
  | {
      readonly config: null;
      readonly context?: never;
      readonly onExporterReady?: never;
      readonly renderEmptyState?: ReactNode;
    };

export type ChartConfiguratorPreviewTitleOptions = {
  /** User-authored Custom Dashboard title. Takes precedence over generated titles. */
  readonly authoredTitle?: string;
  /** User-selected custom event name used when no authored title is available. */
  readonly customEventName?: string;
  /** Apply the L7 title format to the base metric title, including an explicit titleKey. */
  readonly formatAsL7Smoothed?: boolean;
};

const EMPTY_CHART_OPTIONS: ChartConfiguratorPreviewChartOptions = {};

/**
 * Why the preview renders its empty/placeholder state instead of a chart.
 * Absence of a reason (`undefined`) means "not empty" — there is no separate
 * `null` state, so callers leave the prop unset when the preview can render.
 */
export type ChartConfiguratorEmptyStateReason = 'missing-metric' | 'missing-custom-event';

/**
 * Render-only model for the chart configurator preview pane.
 *
 * The parent hook owns draft state and spec construction; this component only
 * renders the date-range control (when the host owns one), the bare chart
 * preview, and empty states for incomplete or unsupported preview configurations.
 */
export type ChartConfiguratorPreviewProps = {
  readonly chartSpec: RAQIV2ChartSpec | null;
  readonly displayMetric: TChartConfiguratorMetrics | null;
  readonly selectedChartType: ChartConfiguratorChartType;
  readonly computedMetricChartTitleLabel: string | undefined;
  readonly overlayOption?: OverlayOption;
  readonly benchmarkType?: BenchmarkOverlayType | null;
  readonly comparisonOffset?: ComparisonOffsetValue;
  readonly comparisonCustomStartDate?: ComparisonCustomStartDateValue;
  readonly tableOptions?: ChartConfiguratorPreviewTableOptions;
  readonly emptyStateReason?: ChartConfiguratorEmptyStateReason;
  readonly titleOptions?: ChartConfiguratorPreviewTitleOptions;
  readonly granularitySelection?: ControlledChartConfiguratorGranularitySelection;
  /**
   * Hosts that own a date range (Explore Mode) pass the allowed presets.
   * Custom dashboard chart editing leaves this unset: date range is a
   * dashboard-level control, not a tile field.
   */
  readonly dateRangeOptions?: readonly RAQIV2DateRangeType[];
  readonly chartOptions?: ChartConfiguratorPreviewChartOptions;
  readonly emptyState?: {
    readonly titleLabel: FormattedText | string;
    readonly subtitleLabel: FormattedText;
    readonly isError?: boolean;
    readonly errorDescription?: FormattedText;
  };
  /**
   * Optional slot for a per-tile filter control (e.g. the custom dashboard
   * chart editor's "Filter by" drawer button). Rendered in the preview toolbar
   * row alongside the date range control, matching Explore Mode's layout.
   */
  readonly filterControlSlot?: ReactElement;
};

/**
 * Live preview shell for controlled chart configurator flows.
 *
 * Incomplete selections render the shared empty chart visual; unsupported
 * configurations render through an abnormal chart card so preview height remains
 * stable.
 */
const ChartConfiguratorPreview: FC<ChartConfiguratorPreviewProps> = ({
  chartSpec,
  displayMetric,
  selectedChartType,
  computedMetricChartTitleLabel,
  overlayOption = 'none',
  benchmarkType = null,
  comparisonOffset,
  comparisonCustomStartDate,
  tableOptions,
  emptyStateReason,
  titleOptions,
  granularitySelection,
  dateRangeOptions,
  chartOptions = EMPTY_CHART_OPTIONS,
  emptyState,
  filterControlSlot,
}) => {
  const { translate } = useRAQIV2TranslationDependencies();
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  const untitledFormulaLabel = tPendingTranslation(
    '(Untitled formula)',
    'Default name shown for a formula that has not been named yet.',
    translationKey('Label.ExploreMode.UntitledFormula', TranslationNamespace.Analytics),
  );
  const selectMetricPreviewLabel = translate(
    translationKey('Placeholder.ExploreMode.SelectMetric', TranslationNamespace.Analytics),
  );
  const selectMetricPreviewSubtitleLabel = tPendingTranslation(
    'Select a metric to preview this chart.',
    'Subtitle shown in the chart configurator preview card before the user has chosen a metric.',
    translationKey(
      'Description.ChartConfigurator.Preview.SelectMetric',
      TranslationNamespace.Analytics,
    ),
  );
  const previewUnavailableLabel = translate(
    translationKey('Description.ChartType.GenericNotSupported', TranslationNamespace.Analytics),
  );
  const previewUnavailableSubtitleLabel = tPendingTranslation(
    'Try a different metric or chart type.',
    'Subtitle shown when the chart configurator preview cannot render the selected chart configuration.',
    translationKey('Description.ChartConfigurator.Unsupported', TranslationNamespace.Analytics),
  );
  const unsupportedGranularityWarningLabel = translate(
    translationKey(
      'Error.ChartConfigurator.UnsupportedSelectedGranularity',
      TranslationNamespace.Analytics,
    ),
  );
  const shouldShowUnsupportedGranularityWarning = Boolean(
    granularitySelection && !granularitySelection.isRequestedGranularitySupported,
  );
  const overlays = useMemo<ChartOverlays>(() => {
    switch (overlayOption) {
      case 'benchmarks':
        return [ChartOverlay.benchmark(benchmarkType ?? undefined)];
      case 'period-over-period':
        return [
          ChartOverlay.comparison({
            relativeOffset: comparisonOffset,
            customStartDate: comparisonCustomStartDate,
          }),
        ];
      case 'none':
      case 'quota':
        return [];
      default:
        return overlayOption satisfies never;
    }
  }, [benchmarkType, comparisonCustomStartDate, comparisonOffset, overlayOption]);
  const title = useMemo(() => {
    if (!chartSpec || !displayMetric) {
      return null;
    }
    const { localizedName } = getAnalyticsMetricDisplayConfig(displayMetric);
    const computedMetricChart = isComputedMetric(chartSpec.metric) ? chartSpec.metric : null;
    const defaultMetricTitleLabel = translate(chartOptions.titleKey ?? localizedName);
    const isPrecomputedL7MetricChart =
      !computedMetricChart &&
      typeof chartSpec.metric === 'string' &&
      (getBaseMetricFromL7(chartSpec.metric) !== null || titleOptions?.formatAsL7Smoothed === true);
    return {
      defaultMetricTitleLabel,
      label: resolveChartConfiguratorPreviewTitleLabel({
        authoredChartTitleLabel: titleOptions?.authoredTitle,
        computedMetricChart,
        computedMetricChartTitleLabel:
          computedMetricChartTitleLabel ??
          (chartOptions.titleKey &&
          !titleOptions?.formatAsL7Smoothed &&
          computedMetricChart &&
          isPureL7SmoothingComputedMetric(computedMetricChart)
            ? defaultMetricTitleLabel
            : undefined),
        defaultMetricTitleLabel,
        fallbackChartTitleLabel: titleOptions?.customEventName,
        formatSmoothingTitleLabel: (metricName) =>
          formatSmoothingChartTitleLabel(tPendingTranslation, metricName),
        isPrecomputedL7MetricChart,
        untitledFormulaLabel: String(untitledFormulaLabel),
      }),
      computedMetricChart,
    };
  }, [
    chartSpec,
    chartOptions.titleKey,
    computedMetricChartTitleLabel,
    displayMetric,
    tPendingTranslation,
    titleOptions,
    translate,
    untitledFormulaLabel,
  ]);
  const table = useMemo(() => {
    if (selectedChartType !== ChartType.Table || !tableOptions || tableOptions.config === null) {
      return null;
    }
    const config = title
      ? {
          ...tableOptions.config,
          titleLabel: title.label
            ? brandUntranslatableText(title.label)
            : title.defaultMetricTitleLabel,
        }
      : tableOptions.config;
    return (
      <ChartActionsProvider value={chartOptions.actionsPolicy ?? false}>
        <div className={styles.previewTableFrame} data-testid='chart-configurator-preview-table'>
          <AnalyticsConfigTable
            config={config}
            tableContext={tableOptions.context}
            onExporterReady={tableOptions.onExporterReady}
            onMetricColumnOrderChange={tableOptions.onMetricColumnOrderChange}
          />
        </div>
      </ChartActionsProvider>
    );
  }, [chartOptions.actionsPolicy, selectedChartType, tableOptions, title]);

  const chart = useMemo(() => {
    if (selectedChartType === ChartType.Table) {
      return null;
    }
    if (!chartSpec || !displayMetric || !isChartConfiguratorSupportedChartType(selectedChartType)) {
      return null;
    }

    const { localizedName, localizedDescription } = getAnalyticsMetricDisplayConfig(displayMetric);
    const chartTitleLabel = title?.label;

    return (
      // The preview chart's header chrome is host-driven: the in-editor preview
      // defaults to no actions, while a dashboard tile host supplies edit/delete
      // via `actionsPolicy`.
      <ChartActionsProvider value={chartOptions.actionsPolicy ?? false}>
        <GenericAnalyticsLayoutItem layout={RAQIV2SpecialLayoutType.FullWidthLayout}>
          <RAQIV2GenericChart
            titleLabel={chartTitleLabel}
            titleKey={chartTitleLabel ? undefined : (chartOptions.titleKey ?? localizedName)}
            definitionTooltipKey={
              title?.computedMetricChart &&
              !isPureL7SmoothingComputedMetric(title.computedMetricChart)
                ? undefined
                : (chartOptions.definitionTooltipKey ?? localizedDescription)
            }
            chartConfig={chartOptions.chartConfig ?? null}
            spec={chartSpec}
            chartType={selectedChartType}
            chartStyleMode={ChartStyleMode.Normal}
            chartHeight={chartOptions.chartHeight}
            overlays={overlays}
            onSelectChartRegion={chartOptions.onSelectChartRegion ?? null}
            quotaConfig={chartOptions.quotaConfig}
            onChartDataUpdated={chartOptions.onChartDataUpdated}
            chartLocation={chartOptions.chartLocation}
          />
        </GenericAnalyticsLayoutItem>
      </ChartActionsProvider>
    );
  }, [chartOptions, chartSpec, displayMetric, overlays, selectedChartType, title]);

  const resolvedEmptyStateReason =
    emptyStateReason ?? (!displayMetric ? 'missing-metric' : undefined);
  const emptyStateLabels = useMemo(() => {
    if (emptyState) {
      return emptyState;
    }
    if (resolvedEmptyStateReason === 'missing-custom-event') {
      return {
        titleLabel: selectMetricPreviewLabel,
        subtitleLabel: selectMetricPreviewSubtitleLabel,
      };
    }
    if (resolvedEmptyStateReason === 'missing-metric') {
      return {
        titleLabel: selectMetricPreviewLabel,
        subtitleLabel: selectMetricPreviewSubtitleLabel,
      };
    }
    return null;
  }, [
    emptyState,
    resolvedEmptyStateReason,
    selectMetricPreviewLabel,
    selectMetricPreviewSubtitleLabel,
  ]);

  const shouldShowDateRangeControl = dateRangeOptions !== undefined && dateRangeOptions.length > 0;
  const shouldShowPreviewToolbar = shouldShowDateRangeControl || Boolean(filterControlSlot);

  return (
    <div className='flex flex-col [flex:1_1_0%] width-full min-width-0 gap-medium'>
      {shouldShowPreviewToolbar && (
        <div className='width-full flex flex-row items-start [flex-wrap:wrap] gap-medium padding-bottom-medium'>
          {shouldShowDateRangeControl && dateRangeOptions ? (
            <ChartConfiguratorDateRangeControl dateRangeOptions={dateRangeOptions} />
          ) : null}
          {filterControlSlot}
        </div>
      )}
      {shouldShowUnsupportedGranularityWarning && (
        <div className='flex items-center gap-xsmall content-system-warning'>
          <Icon name='icon-filled-triangle-exclamation' size='Small' />
          <span className='text-caption-medium'>{unsupportedGranularityWarningLabel}</span>
        </div>
      )}
      <div className={styles.previewChartFrame}>
        {table ??
          chart ??
          (selectedChartType === ChartType.Table && tableOptions?.renderEmptyState ? (
            tableOptions.renderEmptyState
          ) : emptyStateLabels ? (
            <ChartConfiguratorEmptyChartState
              titleLabel={emptyStateLabels.titleLabel}
              subtitleLabel={emptyStateLabels.subtitleLabel}
              chartHeight={chartOptions.chartHeight}
              isError={emptyStateLabels.isError ?? false}
              errorDescription={emptyStateLabels.errorDescription}
            />
          ) : (
            <ChartConfiguratorEmptyChartState
              titleLabel={previewUnavailableLabel}
              subtitleLabel={previewUnavailableSubtitleLabel}
              chartHeight={chartOptions.chartHeight}
              isError
              errorDescription={previewUnavailableSubtitleLabel}
            />
          ))}
      </div>
    </div>
  );
};

export default ChartConfiguratorPreview;
