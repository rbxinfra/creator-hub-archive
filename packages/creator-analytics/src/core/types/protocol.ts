import type { FilterOperation as APIFilterOperation } from '@rbx/client-analytics-query-gateway/v1';

export const AnalyticsGranularity = {
  OneMinute: 'METRIC_GRANULARITY_ONE_MINUTE',
  HalfHour: 'METRIC_GRANULARITY_HALF_HOUR',
  OneHour: 'METRIC_GRANULARITY_ONE_HOUR',
  OneDay: 'METRIC_GRANULARITY_ONE_DAY',
  OneWeek: 'METRIC_GRANULARITY_ONE_WEEK',
  OneMonth: 'METRIC_GRANULARITY_ONE_MONTH',
  None: 'METRIC_GRANULARITY_NONE',
} as const;
export type AnalyticsGranularity = (typeof AnalyticsGranularity)[keyof typeof AnalyticsGranularity];

export const AnalyticsGranularityOrdering = [
  AnalyticsGranularity.OneMinute,
  AnalyticsGranularity.HalfHour,
  AnalyticsGranularity.OneHour,
  AnalyticsGranularity.OneDay,
  AnalyticsGranularity.OneWeek,
  AnalyticsGranularity.OneMonth,
  AnalyticsGranularity.None,
] as const;

export const AnalyticsDateRangeType = {
  Custom: 'Custom',
  Last1Hour: 'Last1Hour',
  Last1Day: 'Last1Day',
  Last3Days: 'Last3Days',
  Last7Days: 'Last7Days',
  Last28Days: 'Last28Days',
  Last56Days: 'Last56Days',
  Last90Days: 'Last90Days',
} as const;
export type AnalyticsDateRangeType =
  (typeof AnalyticsDateRangeType)[keyof typeof AnalyticsDateRangeType];

export const AnalyticsMetricUnit = {
  Bytes: 'Bytes',
  BytesPerSecond: 'BytesPerSecond',
  Days: 'Days',
  Gigabytes: 'Gigabytes',
  GigabytesPerSecond: 'GigabytesPerSecond',
  Hours: 'Hours',
  Invalid: 'Invalid',
  Kilobytes: 'Kilobytes',
  KilobytesPerSecond: 'KilobytesPerSecond',
  Megabytes: 'Megabytes',
  MegabytesPerSecond: 'MegabytesPerSecond',
  Microseconds: 'Microseconds',
  Milliseconds: 'Milliseconds',
  Minutes: 'Minutes',
  Nanoseconds: 'Nanoseconds',
  Number: 'Number',
  NumberPerHours: 'NumberPerHours',
  NumberPerMilliseconds: 'NumberPerMilliseconds',
  NumberPerMinutes: 'NumberPerMinutes',
  NumberPerSecond: 'NumberPerSecond',
  Percentage01: 'Percentage01',
  Percentage0100: 'Percentage0100',
  Robux: 'Robux',
  Seconds: 'Seconds',
  Terabytes: 'Terabytes',
  TerabytesPerSecond: 'TerabytesPerSecond',
  Usd: 'Usd',
} as const;
export type AnalyticsMetricUnit = (typeof AnalyticsMetricUnit)[keyof typeof AnalyticsMetricUnit];

export const AnalyticsMetricValueType = {
  Numeric: 'Numeric',
  String: 'String',
  StringArray: 'StringArray',
} as const;
export type AnalyticsMetricValueType =
  (typeof AnalyticsMetricValueType)[keyof typeof AnalyticsMetricValueType];

export const AnalyticsFilterOperation = {
  Contains: 'FILTER_OPERATION_CONTAINS',
  Equals: 'FILTER_OPERATION_EQUALS',
  Gt: 'FILTER_OPERATION_GT',
  Gte: 'FILTER_OPERATION_GTE',
  Lt: 'FILTER_OPERATION_LT',
  Lte: 'FILTER_OPERATION_LTE',
  Match: 'FILTER_OPERATION_MATCH',
  NotContains: 'FILTER_OPERATION_NOT_CONTAINS',
  NotEqual: 'FILTER_OPERATION_NOT_EQUAL',
} as const satisfies {
  readonly [
    K in Exclude<keyof typeof APIFilterOperation, 'Invalid'>
  ]: (typeof APIFilterOperation)[K];
};
export type AnalyticsFilterOperation =
  (typeof AnalyticsFilterOperation)[keyof typeof AnalyticsFilterOperation];

export const AnalyticsResourceType = {
  AdAccountId: 'AdAccountId',
  Creator: 'Creator',
  Group: 'Group',
  Organization: 'Organization',
  Universe: 'Universe',
} as const;
export type AnalyticsResourceType =
  (typeof AnalyticsResourceType)[keyof typeof AnalyticsResourceType];

export const AnalyticsChartResourceType = {
  Group: 'Group',
  Universe: 'Universe',
  User: 'User',
} as const;
export type AnalyticsChartResourceType =
  (typeof AnalyticsChartResourceType)[keyof typeof AnalyticsChartResourceType];

export type AnalyticsChartResource = {
  readonly id: number;
  readonly type: AnalyticsChartResourceType;
  readonly isLoading?: boolean;
};

export const AnalyticsReservedDimensionValues = {
  Unknown: 'RAQI_RESERVED_DIMENSION_VALUES_UNKNOWN',
  NoValue: 'RAQI_RESERVED_DIMENSION_VALUES_NO_VALUE',
} as const;
export type AnalyticsReservedDimensionValues =
  (typeof AnalyticsReservedDimensionValues)[keyof typeof AnalyticsReservedDimensionValues];

export const AnalyticsDimensionValueType = {
  Enum: 'Enum',
  Dynamic: 'Dynamic',
  DynamicWithPreset: 'DynamicWithPreset',
} as const;
export type AnalyticsDimensionValueType =
  (typeof AnalyticsDimensionValueType)[keyof typeof AnalyticsDimensionValueType];

export const AnalyticsSpecialDimensionRenderer = {
  CohortDay: 'CohortDay',
  CohortWeek: 'CohortWeek',
  Country: 'Country',
  ExperienceEventEndTime: 'ExperienceEventEndTime',
  ExperienceEventStartTime: 'ExperienceEventStartTime',
  FunnelStep: 'FunnelStep',
  Locale: 'Locale',
  Place: 'Place',
  PlaceVersion: 'PlaceVersion',
  Thumbnail: 'Thumbnail',
  Universe: 'Universe',
} as const;
export type AnalyticsSpecialDimensionRenderer =
  (typeof AnalyticsSpecialDimensionRenderer)[keyof typeof AnalyticsSpecialDimensionRenderer];

export const AnalyticsBreakdownValueOrder = {
  SortBySum: 'SortBySum',
  SortByValueAlphabetically: 'SortByValueAlphabetically',
  Unsorted: 'Unsorted',
} as const;
export type AnalyticsBreakdownValueOrder =
  (typeof AnalyticsBreakdownValueOrder)[keyof typeof AnalyticsBreakdownValueOrder];

export const AnalyticsFallbackValue = {
  Invalid: 'Invalid',
  NA: 'NA',
  Zero: 'Zero',
} as const;
export type AnalyticsFallbackValue =
  (typeof AnalyticsFallbackValue)[keyof typeof AnalyticsFallbackValue];

export const AnalyticsSeverity = {
  Error: 'Error',
  Info: 'Info',
  Warning: 'Warning',
} as const;
export type AnalyticsSeverity = (typeof AnalyticsSeverity)[keyof typeof AnalyticsSeverity];

export const AnalyticsAnnotationType = {
  PlaceIcon: 'PlaceIcon',
  PlaceThumbnail: 'PlaceThumbnail',
  PlaceVideo: 'PlaceVideo',
  PlaceVersion: 'PlaceVersion',
  Benchmark: 'Benchmark',
  FunnelStepNameChange: 'FunnelStepNameChange',
  LiveEvent: 'LiveEvent',
  CustomMatchmaking: 'CustomMatchmaking',
  EngineRelease: 'EngineRelease',
  MemoryStoreMemoryUsageAlert: 'MemoryStoreMemoryUsageAlert',
  MemoryStoreRequestsAlert: 'MemoryStoreRequestsAlert',
  ClientCrashRateNotStableAlert: 'ClientCrashRateNotStableAlert',
  RetentionCorhortDisclaimer: 'RetentionCorhortDisclaimer',
  ConfigVersion: 'ConfigVersion',
  Announcement: 'Announcement',
  ExtendedServicesEnablement: 'ExtendedServicesEnablement',
  ConfiguredAlertIncident: 'ConfiguredAlertIncident',
  CreatorRegexChange: 'CreatorRegexChange',
  AdsActivity: 'AdsActivity',
} as const;
export type AnalyticsAnnotationType =
  (typeof AnalyticsAnnotationType)[keyof typeof AnalyticsAnnotationType];
