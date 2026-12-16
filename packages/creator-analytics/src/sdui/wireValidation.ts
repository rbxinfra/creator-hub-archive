import {
  AnalyticsSpecialNumberFormatting,
  CoreChartSummaryType,
  CustomDimensionRendererKind,
  NumericDataPointTransformerType,
  type DimensionMetadata,
  type MetricMetadata,
} from '../core/types/metadata';
import {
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
} from '../core/types/protocol';
import { normalizeDimensionMetadata } from './normalizeDimensionMetadata';
import type { AnalyticsSduiOperations, DimensionMetadataInput } from './types';

type JsonRecord = Readonly<Record<string, unknown>>;
type Check = (v: unknown) => boolean;
export const isRecord = (v: unknown): v is JsonRecord =>
  v !== null && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string';
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const bool = (v: unknown) => typeof v === 'boolean';
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const list =
  (check: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(check);
const dict =
  (check: Check): Check =>
  (v) =>
    isRecord(v) && Object.values(v).every(check);
const oneOf =
  (values: readonly string[]): Check =>
  (v) =>
    str(v) && values.includes(v);
const enumeration = (values: Readonly<Record<string, string>>) => oneOf(Object.values(values));
const shape =
  (fields: Readonly<Record<string, Check>>): Check =>
  (v) =>
    isRecord(v) && Object.entries(fields).every(([key, check]) => check(v[key]));
const strings = list(str);
const text = shape({ key: str, namespace: optional(str) });
const granularities = list(enumeration(AnalyticsGranularity));
const filter = shape({
  dimension: str,
  values: strings,
  operation: optional(enumeration(AnalyticsFilterOperation)),
});
const metricMapping: Check = (v) =>
  isRecord(v) &&
  str(v.defaultMetric) &&
  (v.kind === 'direct' ||
    (str(v.dimension) &&
      ((v.kind === 'percentileFanout' && dict(str)(v.byPercentileType)) ||
        (v.kind === 'aggregationFanout' && dict(str)(v.byAggregationType)))));
const summary: Check = (v) =>
  isRecord(v) &&
  enumeration(CoreChartSummaryType)(v.type) &&
  (v.type !== 'SinglePoint' || num(v.selectedXValue)) &&
  optional(shape({ descriptor: text, arguments: optional(dict((a) => str(a) || num(a))) }))(
    v.specificLabel,
  );
const metric = shape({
  id: str,
  apiMapping: metricMapping,
  resourceTypes: list(enumeration(AnalyticsResourceType)),
  unit: enumeration(AnalyticsMetricUnit),
  valueType: enumeration(AnalyticsMetricValueType),
  decimalPrecision: num,
  isPositiveGood: bool,
  localizedName: text,
  localizedDescription: text,
  retentionDurationDays: num,
  supportedGranularities: granularities,
  selectableGranularities: granularities,
  supportedDimensions: strings,
  supportsPeriodSummary: bool,
  isEligibleForAlerting: optional(bool),
  allowedGranularitiesByStartDateCategory: optional(dict(granularities)),
  suffix: optional(shape({ short: optional(text), long: optional(text) })),
  noDataFallback: optional(enumeration(AnalyticsFallbackValue)),
  fillMissingDatapoints: optional(bool),
  rawQuotaConfig: optional(
    shape({
      metric: optional(str),
      staticValue: optional(num),
      severity: optional(enumeration(AnalyticsSeverity)),
      label: optional(text),
      hideLegend: optional(bool),
    }),
  ),
  dataStatusLegend: optional(shape({ complete: text, incomplete: text })),
  specialNumberFormatting: optional(enumeration(AnalyticsSpecialNumberFormatting)),
  dataPointTransformerType: optional(enumeration(NumericDataPointTransformerType)),
  defaultTotalSummaryTypes: optional(list(summary)),
  totalSeriesNameOverride: optional(text),
} satisfies Record<keyof MetricMetadata, Check>);
const valueRows = list(
  shape({
    value: str,
    filterSupported: bool,
    label: optional(text),
    tooltip: optional(text),
    dataOnly: optional((v) => v === true),
  }),
);
const order = enumeration(AnalyticsBreakdownValueOrder);
const pseudo: Check = (v) =>
  isRecord(v) &&
  ((v.type === 'MetricFanout' && strings(v.supportedDimensionValues) && str(v.totalSeries)) ||
    (v.type === 'TopNBreakdown' &&
      num(v.n) &&
      str(v.filterAndBreakdownDimension) &&
      bool(v.showOther) &&
      (v.limitTimeRange === 'query' || shape({ previousDays: num })(v.limitTimeRange)) &&
      optional(shape({ metric: str, filters: optional(list(filter)) }))(v.orderConfig)));
const dimension = shape({
  id: str,
  name: text,
  singular: optional(bool),
  isUiFilterOnly: optional(bool),
  isFilterable: bool,
  isDurationBucket: bool,
  durationBucketKind: optional(oneOf(['seconds', 'minuteRange', 'days'])),
  filterGroup: optional(text),
  supportedFilterOperations: optional(list(enumeration(AnalyticsFilterOperation))),
  valueType: enumeration(AnalyticsDimensionValueType),
  values: optional(valueRows),
  presetValues: optional(valueRows),
  enumOptions: optional(valueRows),
  unsupportedFilterValues: optional(strings),
  optionOrder: optional(strings),
  breakdownOrdering: (v) =>
    order(v) ||
    shape({
      completeOrder: optional(strings),
      partialOrder: optional(strings),
      remainingSort: optional(order),
    })(v),
  specialRenderer: optional(enumeration(AnalyticsSpecialDimensionRenderer)),
  customRendererKind: optional(enumeration(CustomDimensionRendererKind)),
  descriptionKey: optional(text),
  descriptionDocLinkKey: optional((v) => v === 'filterByMetricsGuide'),
  emptyFilterKey: optional(text),
  namespacesByMetric: optional(shape({ defaultNamespace: str, overrides: optional(dict(str)) })),
  pseudoDimensionConfig: optional(pseudo),
} satisfies Record<keyof DimensionMetadataInput, Check>);

export function invalid(message: string): never {
  throw new Error(`Analytics SDUI template: ${message}`);
}

function assertDictionary<T>(
  raw: unknown,
  name: string,
  check: (v: unknown) => v is T,
): asserts raw is Readonly<Record<string, T>> {
  if (!isRecord(raw)) {
    invalid(`expected ${name} dictionary`);
  }
  for (const [id, value] of Object.entries(raw)) {
    if (!isRecord(value) || value.id !== id || !check(value)) {
      invalid(`invalid ${name}.${id}`);
    }
  }
}
export const readMetrics = (raw: unknown) => {
  assertDictionary(raw, 'metrics', (v): v is MetricMetadata => metric(v));
  return { ...raw };
};

type DimensionDictionary = Readonly<Record<string, DimensionMetadata>>;
const validatedDimensions = new WeakSet<DimensionDictionary>();

export function readDimensions(raw: unknown): DimensionDictionary {
  assertDictionary(raw, 'dimensions', (v): v is DimensionMetadataInput => dimension(v));
  let upgraded: Record<string, DimensionMetadata> | undefined;
  for (const [id, input] of Object.entries(raw)) {
    const meta = normalizeDimensionMetadata(input);
    if (meta !== input) {
      upgraded ??= { ...raw };
      upgraded[id] = meta;
    }
  }
  const result = upgraded ?? raw;
  validatedDimensions.add(result);
  return result;
}

// Documents are readonly. A compiled form already went through this boundary;
// direct documents still get exactly the same validation before their first render.
export const readDocumentDimensions = (
  dimensions: Readonly<Record<string, DimensionMetadataInput>>,
): DimensionDictionary =>
  validatedDimensions.has(dimensions) ? dimensions : readDimensions(dimensions);

const jsonValue: Check = (v) =>
  v === null || str(v) || num(v) || bool(v) || list(jsonValue)(v) || dict(jsonValue)(v);
const jsonObject = dict(jsonValue);
const operation = shape({
  method: oneOf(['get', 'post', 'patch', 'put', 'delete']),
  service: str,
  path: str,
  inputs: optional(
    dict(
      shape({
        type: oneOf(['id', 'number', 'string', 'boolean']),
        optional: optional(bool),
        min: optional(num),
        values: optional(list((v) => str(v) || num(v) || bool(v))),
      }),
    ),
  ),
  query: optional(jsonObject),
  body: optional(jsonObject),
  result: optional(str),
  multipart: optional(shape({ fields: jsonObject, fileField: str, fileRequired: optional(bool) })),
});
export const isOperations = (v: unknown): v is AnalyticsSduiOperations =>
  isRecord(v) && v.version === 1 && dict(operation)(v.entries);

/** The registry permits nonnumeric metadata, but all built-in analytics views display numbers. */
export function requireNumericSduiMetric(meta: MetricMetadata) {
  if (meta.valueType !== AnalyticsMetricValueType.Numeric) {
    invalid(`metric ${meta.id} must be Numeric, received ${meta.valueType}`);
  }
}
