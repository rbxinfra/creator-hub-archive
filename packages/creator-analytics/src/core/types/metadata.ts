import type { ReactNode } from 'react';
import type { ChartColor } from '@rbx/analytics-ui';
import type {
  AnalyticsBreakdownValueOrder,
  AnalyticsDimensionValueType,
  AnalyticsFallbackValue,
  AnalyticsFilterOperation,
  AnalyticsGranularity,
  AnalyticsMetricUnit,
  AnalyticsMetricValueType,
  AnalyticsResourceType,
  AnalyticsSeverity,
  AnalyticsSpecialDimensionRenderer,
} from './protocol';

export const ANALYTICS_TRANSLATION_NAMESPACE = 'CreatorDashboard.Analytics';
export const CONTROLS_TRANSLATION_NAMESPACE = 'CreatorDashboard.Controls';

export type TranslationDescriptor = {
  readonly key: string;
  readonly namespace?: string;
};

/** With no tags or args, returns the untranslated-argument template for this locale. */
export type RichTranslationFormatter = (
  descriptor: TranslationDescriptor,
  tags?: { opening: string; closing: string; content: (chunks: ReactNode) => ReactNode }[],
  args?: Readonly<Record<string, ReactNode>>,
) => ReactNode;

export type PendingTranslationFormatter = (
  english: string,
  description: string,
  descriptor: TranslationDescriptor,
  params?: Readonly<Record<string, string>>,
) => string;

export type AnalyticsHostLinkProps = {
  readonly href: string;
  readonly children: ReactNode;
};

export type AnalyticsHostDocUrls = {
  readonly filterByMetricsGuideUrl?: string;
};

export type AnalyticsHostEntityMaps = {
  readonly countryNamesMap: ReadonlyMap<string, string>;
  readonly localesMap: ReadonlyMap<string, string>;
  readonly thumbnailUrlsMap: ReadonlyMap<string, string>;
  readonly universeNamesMap: ReadonlyMap<string, string>;
  readonly avatarItemNamesMap: ReadonlyMap<string, string>;
  readonly announcementNamesMap: ReadonlyMap<string, string>;
  readonly developerProductNamesMap: ReadonlyMap<string, string>;
};

export const StartDateCategory = {
  WithinLastHour: 'withinLastHour',
  WithinLast1Day: 'withinLast1Day',
  WithinLast7Days: 'withinLast7Days',
  WithinLast28Days: 'withinLast28Days',
  WithinLast365Days: 'withinLast365Days',
  OneYearAgo: 'oneYearAgo',
} as const;
export type StartDateCategory = (typeof StartDateCategory)[keyof typeof StartDateCategory];

export const DurationCategory = {
  LessThanOneHour: 'lessThanOneHour',
  LessThanOneDay: 'lessThanOneDay',
  LessThanOneWeek: 'lessThanOneWeek',
  LessThanOneMonth: 'lessThanOneMonth',
  LessThanOneYear: 'lessThanOneYear',
  GreaterThanOneYear: 'greaterThanOneYear',
} as const;
export type DurationCategory = (typeof DurationCategory)[keyof typeof DurationCategory];

export type GranularityDurationConstraintRule = {
  readonly type?: 'duration';
  readonly minDurationMs?: number;
  readonly maxDurationMs?: number;
};

export type GranularityFreshnessConstraintRule = {
  readonly type: 'freshness';
  readonly startWithinDays: number;
};

export type GranularityConstraintRule =
  | GranularityDurationConstraintRule
  | GranularityFreshnessConstraintRule;

export type GranularityUnavailableReason = {
  readonly type: 'constraints';
  readonly rules: readonly GranularityConstraintRule[];
};

export type RawMetricQuotaConfig = {
  readonly metric?: string;
  readonly staticValue?: number;
  readonly severity?: AnalyticsSeverity;
  readonly label?: TranslationDescriptor;
  readonly hideLegend?: boolean;
};

export type NormalizedQuotaConfig<TMetric extends string = string, TKey = TranslationDescriptor> =
  | { readonly type: 'Metric'; readonly metric: TMetric }
  | {
      readonly type: 'Static';
      readonly value: number;
      readonly color?: ChartColor;
      readonly labelKey?: TKey;
      readonly hideLegend?: boolean;
    };

export type MetricApiMapping =
  | { readonly kind: 'direct'; readonly defaultMetric: string }
  | {
      readonly kind: 'percentileFanout';
      readonly defaultMetric: string;
      readonly dimension: string;
      readonly byPercentileType: Readonly<Partial<Record<string, string>>>;
    }
  | {
      readonly kind: 'aggregationFanout';
      readonly defaultMetric: string;
      readonly dimension: string;
      readonly byAggregationType: Readonly<Record<string, string>>;
    };

export const AnalyticsSpecialNumberFormatting = {
  InExperienceCurrency: 'inExperienceCurrency',
} as const;
export type AnalyticsSpecialNumberFormatting =
  (typeof AnalyticsSpecialNumberFormatting)[keyof typeof AnalyticsSpecialNumberFormatting];

export const NumericDataPointTransformerType = {
  PercentageOfFirstPoint: 'PercentageOfFirstPoint',
  ScaleBackBy100: 'ScaleBackBy100',
  ScaleBackBy60: 'ScaleBackBy60',
  ScaleBackBy3600: 'ScaleBackBy3600',
  ScaleBackBy1000: 'ScaleBackBy1000',
  ScaleBackBy1000000000: 'ScaleBackBy1000000000',
} as const;
export type NumericDataPointTransformerType =
  (typeof NumericDataPointTransformerType)[keyof typeof NumericDataPointTransformerType];

export const CoreChartSummaryType = {
  Total: 'Total',
  TotalAbsoluteValue: 'TotalAbsoluteValue',
  Average: 'Average',
  SinglePoint: 'SinglePoint',
  TopBreakdown: 'TopBreakdown',
  GrowthRate: 'GrowthRate',
  QuotaPercentageUsage: 'QuotaPercentageUsage',
  LastValue: 'LastValue',
} as const;
export type CoreChartSummaryType = (typeof CoreChartSummaryType)[keyof typeof CoreChartSummaryType];

export type CoreSingleMetricSummaryType = Exclude<
  CoreChartSummaryType,
  typeof CoreChartSummaryType.TopBreakdown | typeof CoreChartSummaryType.QuotaPercentageUsage
>;

export type CoreCompoundSingleMetricSummaryType =
  | {
      readonly type: Exclude<CoreSingleMetricSummaryType, typeof CoreChartSummaryType.SinglePoint>;
      readonly specificLabel?: {
        readonly descriptor: TranslationDescriptor;
        readonly arguments?: Readonly<Record<string, string | number>>;
      };
    }
  | {
      readonly type: typeof CoreChartSummaryType.SinglePoint;
      readonly selectedXValue: number;
      readonly specificLabel?: {
        readonly descriptor: TranslationDescriptor;
        readonly arguments?: Readonly<Record<string, string | number>>;
      };
    };

export type CoreCompoundAggregatedBreakdownSummaryType = {
  readonly type: typeof CoreChartSummaryType.TopBreakdown;
};

export type CoreCompoundSummaryType =
  | CoreCompoundSingleMetricSummaryType
  | CoreCompoundAggregatedBreakdownSummaryType
  | {
      readonly type: typeof CoreChartSummaryType.QuotaPercentageUsage;
    };

export type MetricMetadata = {
  readonly id: string;
  readonly apiMapping: MetricApiMapping;
  readonly resourceTypes: readonly AnalyticsResourceType[];
  readonly valueType: AnalyticsMetricValueType;
  readonly unit: AnalyticsMetricUnit;
  readonly decimalPrecision: number;
  readonly isPositiveGood: boolean;
  readonly localizedName: TranslationDescriptor;
  readonly localizedDescription: TranslationDescriptor;
  readonly retentionDurationDays: number;
  readonly supportedGranularities: readonly AnalyticsGranularity[];
  readonly selectableGranularities: readonly AnalyticsGranularity[];
  readonly allowedGranularitiesByStartDateCategory?: Readonly<
    Partial<Record<StartDateCategory, readonly AnalyticsGranularity[]>>
  >;
  readonly supportedDimensions: readonly string[];
  readonly supportsPeriodSummary: boolean;
  readonly isEligibleForAlerting?: boolean;
  readonly suffix?: {
    readonly long?: TranslationDescriptor;
    readonly short?: TranslationDescriptor;
  };
  readonly noDataFallback?: AnalyticsFallbackValue;
  readonly fillMissingDatapoints?: boolean;
  readonly rawQuotaConfig?: RawMetricQuotaConfig;
  readonly dataStatusLegend?: {
    readonly complete: TranslationDescriptor;
    readonly incomplete: TranslationDescriptor;
  };
  readonly specialNumberFormatting?: AnalyticsSpecialNumberFormatting;
  readonly dataPointTransformerType?: NumericDataPointTransformerType;
  readonly defaultTotalSummaryTypes?: readonly CoreCompoundSummaryType[];
  readonly totalSeriesNameOverride?: TranslationDescriptor;
};

export type DimensionNamespaceMapping = {
  readonly defaultNamespace: string;
  readonly overrides?: Readonly<Partial<Record<string, string>>>;
};

export type DimensionValueMetadata = {
  readonly value: string;
  readonly filterSupported: boolean;
  /** Omitted for special renderers and values displayed as raw text. */
  readonly label?: TranslationDescriptor;
  readonly tooltip?: TranslationDescriptor;
  /** Apply these facts to returned data, but do not seed this value as a preset. */
  readonly dataOnly?: true;
};

export type DimensionSortOrderConfig =
  | AnalyticsBreakdownValueOrder
  | {
      readonly completeOrder?: readonly string[];
      readonly partialOrder?: readonly string[];
      readonly remainingSort?: AnalyticsBreakdownValueOrder;
    };

export type PseudoDimensionMetadata =
  | {
      readonly type: 'MetricFanout';
      readonly supportedDimensionValues: readonly string[];
      readonly totalSeries: string;
    }
  | {
      readonly type: 'TopNBreakdown';
      readonly n: number;
      readonly filterAndBreakdownDimension: string;
      readonly orderConfig?: {
        readonly metric: string;
        readonly filters?: readonly {
          readonly dimension: string;
          readonly values: readonly string[];
          readonly operation?: AnalyticsFilterOperation;
        }[];
      };
      readonly limitTimeRange: 'query' | { readonly previousDays: number };
      readonly showOther: boolean;
    };

export const CustomDimensionRendererKind = {
  JourneyVersion: 'JourneyVersion',
  AnnouncementId: 'AnnouncementId',
  AnnouncementPublishDate: 'AnnouncementPublishDate',
  AdRewardId: 'AdRewardId',
  WorkflowType: 'WorkflowType',
  FirstSeenPlaceVersion: 'FirstSeenPlaceVersion',
} as const;
export type CustomDimensionRendererKind =
  (typeof CustomDimensionRendererKind)[keyof typeof CustomDimensionRendererKind];

export type DimensionMetadata = {
  readonly id: string;
  readonly name: TranslationDescriptor;
  readonly singular?: boolean;
  readonly isUiFilterOnly?: boolean;
  readonly isFilterable: boolean;
  readonly isDurationBucket: boolean;
  readonly durationBucketKind?: 'seconds' | 'minuteRange' | 'days';
  readonly filterGroup?: TranslationDescriptor;
  readonly supportedFilterOperations?: readonly AnalyticsFilterOperation[];
  readonly valueType: AnalyticsDimensionValueType;
  /**
   * One row per known value. Presets retain declaration order; `dataOnly` rows describe
   * observed values without seeding choices. Unknown backend values are not denied by omission.
   */
  readonly values?: readonly DimensionValueMetadata[];
  readonly optionOrder?: readonly string[];
  readonly breakdownOrdering: DimensionSortOrderConfig;
  readonly specialRenderer?: AnalyticsSpecialDimensionRenderer;
  readonly customRendererKind?: CustomDimensionRendererKind;
  readonly descriptionKey?: TranslationDescriptor;
  readonly descriptionDocLinkKey?: 'filterByMetricsGuide';
  readonly emptyFilterKey?: TranslationDescriptor;
  readonly namespacesByMetric?: DimensionNamespaceMapping;
  readonly pseudoDimensionConfig?: PseudoDimensionMetadata;
};
