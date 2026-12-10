import type { DimensionMetadata, MetricMetadata } from '../types/metadata';
import type { AnalyticsGranularity } from '../types/protocol';
import { getUnsupportedDimensionFilterValues } from '../utils/dimensionValues';
import {
  getCoreFanoutOwnedDimension,
  splitCoreMetricVariantFromBreakdown,
  type MetricVariant,
} from '../utils/metricVariant';

/**
 * Early client validation. RAQI remains authoritative: document the backend analog of
 * new variants and keep the chart messages for client and backend failures in sync.
 */
export enum AnalyticsValidationErrorType {
  /** QueryValidationFailed (2001): the converter rejects the metric/granularity pair. */
  UnsupportedGranularity = 'unsupported_granularity',
  /** QueryValidationFailed (2001): unsupported grouping for the metric. */
  UnsupportedBreakdown = 'unsupported_breakdown',
  /** QueryValidationFailed (2001): unsupported filter dimension for the metric. */
  UnsupportedFilter = 'unsupported_filter',
  /** QueryValidationDetails { field: FILTER, subject, rejected_values }. */
  UnsupportedFilterValue = 'unsupported_filter_value',
  /** Caller error: ACE rejects multiple CONTAINS filters on the same dimension. */
  InvalidOtherSeriesSelection = 'invalid_other_series_selection',
}

export class AnalyticsValidationError<
  TMetric extends string = string,
  TDimension extends string = string,
> extends Error {
  type: AnalyticsValidationErrorType;

  metric: TMetric;

  dimension?: TDimension;

  constructor(
    type: AnalyticsValidationErrorType,
    msg: string,
    metric: TMetric,
    dimension?: TDimension,
  ) {
    super(msg);
    Object.setPrototypeOf(this, new.target.prototype);
    this.type = type;
    this.metric = metric;
    this.dimension = dimension;
  }
}

export type CoreValidatableRequest<
  TMetric extends string = string,
  TDimension extends string = string,
> = {
  readonly metric: TMetric;
  readonly granularity: AnalyticsGranularity;
  readonly breakdown?: readonly TDimension[];
  readonly metricVariant?: MetricVariant;
  readonly filter?: readonly {
    readonly dimension: TDimension;
    readonly values: readonly string[];
  }[];
};

export const validateCoreAnalyticsRequest = <
  TMetric extends string = string,
  TDimension extends string = string,
>({
  request,
  metricMeta,
  resolveDimensionMeta,
  mapFanoutDimension,
}: {
  readonly request: CoreValidatableRequest<TMetric, TDimension>;
  // Absent config means "not specified"; an explicit empty list means "none supported".
  readonly metricMeta: Partial<
    Pick<MetricMetadata, 'supportedGranularities' | 'supportedDimensions'>
  >;
  readonly resolveDimensionMeta: (
    dimension: TDimension,
  ) => Pick<DimensionMetadata, 'valueType' | 'values'> | undefined;
  readonly mapFanoutDimension?: (dimension: string) => TDimension;
}): AnalyticsValidationError<TMetric, TDimension>[] => {
  const errors: AnalyticsValidationError<TMetric, TDimension>[] = [];
  const { metric, granularity, filter } = request;
  const { metricVariant, breakdown } = splitCoreMetricVariantFromBreakdown(
    request.metricVariant,
    request.breakdown,
  );

  const metricGranularities = metricMeta.supportedGranularities;
  if (metricGranularities && !metricGranularities.includes(granularity)) {
    errors.push(
      new AnalyticsValidationError<TMetric, TDimension>(
        AnalyticsValidationErrorType.UnsupportedGranularity,
        `Metric ${metric} does not support granularity ${granularity}. Supported granularities: ${metricGranularities.join(
          ', ',
        )}`,
        metric,
        undefined,
      ),
    );
  }

  const metricDimensions = metricMeta.supportedDimensions;
  breakdown.forEach((dimension) => {
    if (metricDimensions && !metricDimensions.includes(dimension)) {
      errors.push(
        new AnalyticsValidationError(
          AnalyticsValidationErrorType.UnsupportedBreakdown,
          `Metric ${metric} does not support breakdown dimension ${dimension}. Supported dimensions: ${metricDimensions.join(
            ', ',
          )}`,
          metric,
          dimension,
        ),
      );
    }
  });

  const rawFanoutDimension = getCoreFanoutOwnedDimension(metricVariant);
  if (rawFanoutDimension && metricDimensions && !metricDimensions.includes(rawFanoutDimension)) {
    const typedFanout = mapFanoutDimension ? mapFanoutDimension(rawFanoutDimension) : undefined;
    errors.push(
      new AnalyticsValidationError<TMetric, TDimension>(
        AnalyticsValidationErrorType.UnsupportedBreakdown,
        `Metric ${metric} does not support breakdown dimension ${rawFanoutDimension}. Supported dimensions: ${metricDimensions.join(
          ', ',
        )}`,
        metric,
        typedFanout,
      ),
    );
  }

  if (filter) {
    filter.forEach(({ dimension }) => {
      if (metricDimensions && !metricDimensions.includes(dimension)) {
        errors.push(
          new AnalyticsValidationError(
            AnalyticsValidationErrorType.UnsupportedFilter,
            `Metric ${metric} does not support filter dimension ${dimension}. Supported dimensions: ${metricDimensions.join(
              ', ',
            )}`,
            metric,
            dimension,
          ),
        );
      }
    });

    filter.forEach(({ dimension, values }) => {
      const meta = resolveDimensionMeta(dimension);
      if (!meta) {
        return;
      }
      const denied = getUnsupportedDimensionFilterValues(meta);
      const unsupportedValues = values.filter((value) => denied.has(value));
      if (unsupportedValues.length > 0) {
        errors.push(
          new AnalyticsValidationError(
            AnalyticsValidationErrorType.UnsupportedFilterValue,
            `Dimension ${dimension} does not support filter value(s) ${unsupportedValues.join(
              ', ',
            )} for metric ${metric}.`,
            metric,
            dimension,
          ),
        );
      }
    });
  }

  return errors;
};
