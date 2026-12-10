import { validateConfiguredRAQIV2Request } from '@rbx/creator-analytics/configured';
import {
  AnalyticsValidationError,
  AnalyticsValidationErrorType,
} from '@rbx/creator-analytics/core';
import type { TRAQIV2Dimension, TRAQIV2UIMetric } from '@rbx/creator-hub-analytics-config';
import { getUIMetricFromAtomicMetricLike, isComputedMetric } from '../types/ComputedMetric';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';

export { AnalyticsValidationErrorType as RAQIV2ValidationErrorType };

export const RAQIV2ValidationError = AnalyticsValidationError<TRAQIV2UIMetric, TRAQIV2Dimension>;
export type RAQIV2ValidationError = AnalyticsValidationError<TRAQIV2UIMetric, TRAQIV2Dimension>;

export const validateRAQIV2Request = (request: RAQIV2UIQueryRequest): RAQIV2ValidationError[] => {
  if (isComputedMetric(request.metric)) {
    return [];
  }
  return validateConfiguredRAQIV2Request({
    metric: getUIMetricFromAtomicMetricLike(request.metric),
    granularity: request.granularity,
    breakdown: request.breakdown,
    metricVariant: request.metricVariant,
    filter: request.filter,
  });
};
