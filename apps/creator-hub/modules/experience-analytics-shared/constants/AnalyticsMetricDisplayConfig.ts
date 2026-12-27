import {
  ConfiguredCellBackgroundType,
  ConfiguredExploreChartType,
  ConfiguredMetricValueRendererType,
  ConfiguredTableCellBackgroundColor,
  RAQIV2MetricValueType,
  getConfiguredMetricDisplayConfig,
  getConfiguredPreferredChartType,
  isConfiguredNumericUIMetric,
  isConfiguredRAQIV2UIMetric,
  p10AndP50BenchmarkPercentiles,
  type ConfiguredColumnDisplayOverrides,
  type ConfiguredNonNumericUIMetric,
  type ConfiguredNumericUIMetric,
  type ConfiguredSummaryCompoundItem,
  type TRAQIV2Metric,
  type TRAQIV2MetricDisplayConfig,
} from '@rbx/creator-analytics/configured';
import {
  type AnalyticsSpecialNumberFormatting,
  CoreChartSummaryType,
  type NumericDataPointTransformerType,
} from '@rbx/creator-analytics/core';
import type { TranslationKey } from '@modules/analytics-translations/types';
import { ChartType } from '@modules/charts-generic/charts/types/ChartTypes';
import type { TableColumnConfig } from '@modules/charts-generic/tables/types/GenericColumnType';
import { CellBackgroundType } from '@modules/charts-generic/tables/types/GenericColumnType';
import { TableCellBackgroundColor } from '@modules/charts-generic/tables/types/TableCellBackgroundColor';
import type { RAQIV2CompoundSummaryType } from '../enums/RAQIV2SummaryType';
// oxlint-disable-next-line import/no-named-as-default
import RAQIV2SummaryType from '../enums/RAQIV2SummaryType';
import type { SpecOverride } from '../utils/computeRAQIV2SpecOverride';
import { descriptorToTranslationKey } from '../utils/descriptorToTranslationKey';

export { p10AndP50BenchmarkPercentiles };

export type TRAQIV2NonNumericUIMetric = ConfiguredNonNumericUIMetric;
export type TRAQIV2NumericUIMetric = ConfiguredNumericUIMetric;

export const isRAQIV2UIMetric = isConfiguredRAQIV2UIMetric;
export const isNumericUIMetric = isConfiguredNumericUIMetric;

export enum RAQIV2MetricValueRendererType {
  WinningSegments = 'WinningSegments',
}

type ColumnDisplayConfigOverrides = {
  titleKey?: TranslationKey;
  tooltipKey?: TranslationKey;
  cellBackground?: {
    type: CellBackgroundType;
    color: TableCellBackgroundColor;
  };
  widthWeight?: number;
  columnAlignment?: TableColumnConfig<string>['columnAlignment'];
};

type BaseMetricDisplayConfig = {
  defaultTotalSummaryTypes?: RAQIV2CompoundSummaryType[];
  columnDisplayConfigOverrides?: ColumnDisplayConfigOverrides;
  exploreModeChartType?: ChartType;
  exploreModeSpecOverride?: SpecOverride;
  specialNumberFormatting?: AnalyticsSpecialNumberFormatting;
  loggingMetricOverride?: string;
};

type NumericMetricDisplayConfig = BaseMetricDisplayConfig & {
  dataPointTransformerType?: NumericDataPointTransformerType;
  totalSeriesNameOverride?: TranslationKey;
};

type NonNumericMetricDisplayConfig = BaseMetricDisplayConfig & {
  rendererType?: RAQIV2MetricValueRendererType;
  valueTranslationKeys?: Record<string, { name: TranslationKey }>;
};

type StronglyTypedNonNumericMetricDisplayConfig = NonNumericMetricDisplayConfig & {
  valueType: RAQIV2MetricValueType.String | RAQIV2MetricValueType.StringArray;
};
type StronglyTypedNumericMetricDisplayConfig = NumericMetricDisplayConfig & {
  valueType: RAQIV2MetricValueType.Numeric;
};

type MetricDisplayConfig = TRAQIV2MetricDisplayConfig &
  (StronglyTypedNonNumericMetricDisplayConfig | StronglyTypedNumericMetricDisplayConfig);

const EXPLORE_CHART_TYPE_MAP: Readonly<Record<ConfiguredExploreChartType, ChartType>> = {
  [ConfiguredExploreChartType.Spline]: ChartType.Spline,
  [ConfiguredExploreChartType.Area]: ChartType.Area,
  [ConfiguredExploreChartType.Column]: ChartType.Column,
  [ConfiguredExploreChartType.Map]: ChartType.Map,
  [ConfiguredExploreChartType.Bar]: ChartType.Bar,
  [ConfiguredExploreChartType.Pie]: ChartType.Pie,
  [ConfiguredExploreChartType.DurationSpline]: ChartType.DurationSpline,
  [ConfiguredExploreChartType.DurationArea]: ChartType.DurationArea,
  [ConfiguredExploreChartType.MultipleMetricSpline]: ChartType.MultipleMetricSpline,
  [ConfiguredExploreChartType.Table]: ChartType.Table,
};

const CELL_BACKGROUND_TYPE_MAP: Readonly<Record<ConfiguredCellBackgroundType, CellBackgroundType>> =
  {
    [ConfiguredCellBackgroundType.ValueOpacityFill]: CellBackgroundType.ValueOpacityFill,
    [ConfiguredCellBackgroundType.ValuePercentageWidthFill]:
      CellBackgroundType.ValuePercentageWidthFill,
  };

const CELL_BACKGROUND_COLOR_MAP: Readonly<
  Record<ConfiguredTableCellBackgroundColor, TableCellBackgroundColor>
> = {
  [ConfiguredTableCellBackgroundColor.Positive]: TableCellBackgroundColor.Positive,
  [ConfiguredTableCellBackgroundColor.Negative]: TableCellBackgroundColor.Negative,
  [ConfiguredTableCellBackgroundColor.Progression]: TableCellBackgroundColor.Progression,
  [ConfiguredTableCellBackgroundColor.Highlight]: TableCellBackgroundColor.Highlight,
};

const RENDERER_TYPE_MAP: Readonly<
  Record<ConfiguredMetricValueRendererType, RAQIV2MetricValueRendererType>
> = {
  [ConfiguredMetricValueRendererType.WinningSegments]:
    RAQIV2MetricValueRendererType.WinningSegments,
};

const mapSummaryItem = (item: ConfiguredSummaryCompoundItem): RAQIV2CompoundSummaryType => {
  const specificLabel =
    'specificLabel' in item && item.specificLabel
      ? {
          translationKey: descriptorToTranslationKey(item.specificLabel.descriptor),
          ...(item.specificLabel.arguments
            ? {
                arguments: Object.fromEntries(
                  Object.entries(item.specificLabel.arguments).map(([key, value]) => [
                    key,
                    String(value),
                  ]),
                ),
              }
            : {}),
        }
      : undefined;

  switch (item.type) {
    case CoreChartSummaryType.SinglePoint:
      return {
        type: RAQIV2SummaryType.SinglePoint,
        selectedXValue: item.selectedXValue,
        ...(specificLabel ? { specificLabel } : {}),
      };
    case CoreChartSummaryType.QuotaPercentageUsage:
      return {
        type: RAQIV2SummaryType.QuotaPercentageUsage,
        ...(specificLabel ? { specificLabel } : {}),
      };
    case CoreChartSummaryType.Average:
      return {
        type: RAQIV2SummaryType.Average,
        ...(specificLabel ? { specificLabel } : {}),
      };
    case CoreChartSummaryType.Total:
      return {
        type: RAQIV2SummaryType.Total,
        ...(specificLabel ? { specificLabel } : {}),
      };
    case CoreChartSummaryType.TotalAbsoluteValue:
      return {
        type: RAQIV2SummaryType.TotalAbsoluteValue,
        ...(specificLabel ? { specificLabel } : {}),
      };
    case CoreChartSummaryType.GrowthRate:
      return {
        type: RAQIV2SummaryType.GrowthRate,
        ...(specificLabel ? { specificLabel } : {}),
      };
    case CoreChartSummaryType.LastValue:
      return {
        type: RAQIV2SummaryType.LastValue,
        ...(specificLabel ? { specificLabel } : {}),
      };
    default: {
      const exhaustiveCheck: never = item;
      throw new Error(`Unsupported summary type: ${String(exhaustiveCheck)}`);
    }
  }
};

const mapColumnOverrides = (
  overrides: ConfiguredColumnDisplayOverrides | undefined,
): ColumnDisplayConfigOverrides | undefined => {
  if (!overrides) {
    return undefined;
  }
  return {
    ...(overrides.titleKey ? { titleKey: descriptorToTranslationKey(overrides.titleKey) } : {}),
    ...(overrides.tooltipKey
      ? { tooltipKey: descriptorToTranslationKey(overrides.tooltipKey) }
      : {}),
    ...(overrides.cellBackground
      ? {
          cellBackground: {
            type: CELL_BACKGROUND_TYPE_MAP[overrides.cellBackground.type],
            color: CELL_BACKGROUND_COLOR_MAP[overrides.cellBackground.color],
          },
        }
      : {}),
    ...(overrides.widthWeight !== undefined ? { widthWeight: overrides.widthWeight } : {}),
    ...(overrides.columnAlignment ? { columnAlignment: overrides.columnAlignment } : {}),
  };
};

const metricDisplayConfigCache = new Map<TRAQIV2Metric, MetricDisplayConfig>();

const getMetricDisplayConfig = (metric: TRAQIV2Metric): MetricDisplayConfig => {
  const cached = metricDisplayConfigCache.get(metric);
  if (cached) {
    return { ...cached };
  }

  const configured = getConfiguredMetricDisplayConfig(metric);
  const mappedColumnOverrides = mapColumnOverrides(configured.columnDisplayConfigOverrides);
  const mappedExploreSpecOverride = configured.exploreModeSpecOverride;
  const baseFields: BaseMetricDisplayConfig = {
    ...(configured.defaultTotalSummaryTypes !== undefined
      ? { defaultTotalSummaryTypes: configured.defaultTotalSummaryTypes.map(mapSummaryItem) }
      : {}),
    ...(mappedColumnOverrides !== undefined
      ? { columnDisplayConfigOverrides: mappedColumnOverrides }
      : {}),
    ...(configured.exploreModeChartType !== undefined
      ? { exploreModeChartType: EXPLORE_CHART_TYPE_MAP[configured.exploreModeChartType] }
      : {}),
    ...(mappedExploreSpecOverride !== undefined
      ? { exploreModeSpecOverride: mappedExploreSpecOverride }
      : {}),
    ...(configured.specialNumberFormatting !== undefined
      ? { specialNumberFormatting: configured.specialNumberFormatting }
      : {}),
    ...(configured.loggingMetricOverride !== undefined
      ? { loggingMetricOverride: configured.loggingMetricOverride }
      : {}),
  };

  if (configured.valueType === RAQIV2MetricValueType.Numeric) {
    const {
      defaultTotalSummaryTypes: _s,
      columnDisplayConfigOverrides: _c,
      exploreModeChartType: _e,
      exploreModeSpecOverride: _es,
      specialNumberFormatting: _sf,
      loggingMetricOverride: _l,
      dataPointTransformerType,
      totalSeriesNameOverride,
      ...codegenDisplay
    } = configured;
    const numericResult: MetricDisplayConfig = {
      ...codegenDisplay,
      ...baseFields,
      valueType: configured.valueType,
      ...(dataPointTransformerType !== undefined ? { dataPointTransformerType } : {}),
      ...(totalSeriesNameOverride !== undefined
        ? { totalSeriesNameOverride: descriptorToTranslationKey(totalSeriesNameOverride) }
        : {}),
    };
    metricDisplayConfigCache.set(metric, numericResult);
    return { ...numericResult };
  }

  const {
    defaultTotalSummaryTypes: _s,
    columnDisplayConfigOverrides: _c,
    exploreModeChartType: _e,
    exploreModeSpecOverride: _es,
    specialNumberFormatting: _sf,
    loggingMetricOverride: _l,
    rendererType,
    valueTranslationKeys,
    ...codegenDisplay
  } = configured;
  const nonNumericResult: MetricDisplayConfig = {
    ...codegenDisplay,
    ...baseFields,
    valueType: configured.valueType,
    ...(rendererType !== undefined ? { rendererType: RENDERER_TYPE_MAP[rendererType] } : {}),
    ...(valueTranslationKeys !== undefined
      ? {
          valueTranslationKeys: Object.fromEntries(
            Object.entries(valueTranslationKeys).map(([segKey, entry]) => [
              segKey,
              { name: descriptorToTranslationKey(entry.name) },
            ]),
          ),
        }
      : {}),
  };
  metricDisplayConfigCache.set(metric, nonNumericResult);
  return { ...nonNumericResult };
};

export const getPreferredChartType = (metric: TRAQIV2Metric | null): ChartType =>
  EXPLORE_CHART_TYPE_MAP[getConfiguredPreferredChartType(metric)];

export default getMetricDisplayConfig;
