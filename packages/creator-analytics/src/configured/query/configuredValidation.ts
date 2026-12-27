import {
  RAQIV2MetricToSupportedDimensions,
  RAQIV2MetricToSupportedGranularities,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
  type TRAQIV2UIMetric,
} from '@rbx/creator-hub-analytics-config';
import type { AnalyticsValidationError } from '../../core/query/validateRequest';
import {
  validateCoreAnalyticsRequest,
  type CoreValidatableRequest,
} from '../../core/query/validateRequest';
import { CorePseudoDimension } from '../../core/utils/metricVariant';
import { resolveDimensionMetadata } from '../resolvers/resolveDimensionMetadata';

const mapCoreFanoutToConfiguredDimension = (dimension: string): TRAQIV2Dimension => {
  if (dimension === CorePseudoDimension.PercentileType) {
    return RAQIV2UIPseudoDimension.PercentileType;
  }
  return RAQIV2UIPseudoDimension.AggregationType;
};

const ALL_CONFIGURED_DIMENSIONS_CACHE = new Map<
  string,
  ReturnType<typeof resolveDimensionMetadata>
>();

const safeResolveDimensionMetadata = (dimension: TRAQIV2Dimension) => {
  const cached = ALL_CONFIGURED_DIMENSIONS_CACHE.get(dimension);
  if (cached) {
    return cached;
  }
  try {
    const resolved = resolveDimensionMetadata(dimension);
    ALL_CONFIGURED_DIMENSIONS_CACHE.set(dimension, resolved);
    return resolved;
  } catch {
    return undefined;
  }
};

export const validateConfiguredRAQIV2Request = (
  request: CoreValidatableRequest<TRAQIV2UIMetric, TRAQIV2Dimension>,
): AnalyticsValidationError<TRAQIV2UIMetric, TRAQIV2Dimension>[] => {
  return validateCoreAnalyticsRequest({
    request,
    metricMeta: {
      supportedDimensions: RAQIV2MetricToSupportedDimensions[request.metric],
      supportedGranularities: RAQIV2MetricToSupportedGranularities[request.metric],
    },
    resolveDimensionMeta: safeResolveDimensionMetadata,
    mapFanoutDimension: mapCoreFanoutToConfiguredDimension,
  });
};
