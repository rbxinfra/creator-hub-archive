/**
 * Query Parameter Parsers
 *
 * Utility functions for parsing analytics query parameters from URL strings.
 * These parsers return undefined for invalid or missing values, allowing
 * consumers to apply their own defaults.
 */

import {
  RAQIV2DateRangeType,
  RAQIV2Dimension,
  RAQIV2MetricGranularity,
  RAQIV2UIPseudoDimension,
  type TRAQIV2Dimension,
} from '@rbx/creator-analytics/configured';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import type { TUIGranularity } from '../../utils/seriesGranularities';
import { QueryParamGranularity } from '../AnalyticsCurrentGranularityProvider';
import { BREAKDOWN_NONE_SENTINEL, type ParsedQueryParam } from './sharedQueryParams';

export {
  BREAKDOWN_NONE_SENTINEL,
  type ParsedQueryParam,
  parseTimestamp,
  parseAnnotations,
} from './sharedQueryParams';

const isSupportedDimension = (value: string): value is TRAQIV2Dimension =>
  isValidEnumValue(RAQIV2Dimension, value) || isValidEnumValue(RAQIV2UIPseudoDimension, value);

// Query param granularity to UI granularity mapping
const queryGranularityToUIGranularity: Record<QueryParamGranularity, TUIGranularity> = {
  [QueryParamGranularity.Monthly]: RAQIV2MetricGranularity.OneMonth,
  [QueryParamGranularity.Weekly]: RAQIV2MetricGranularity.OneWeek,
  [QueryParamGranularity.Daily]: RAQIV2MetricGranularity.OneDay,
  [QueryParamGranularity.Hourly]: RAQIV2MetricGranularity.OneHour,
  [QueryParamGranularity.Minutely]: RAQIV2MetricGranularity.OneMinute,
  [QueryParamGranularity.ThirtyMinutely]: RAQIV2MetricGranularity.HalfHour,
  [QueryParamGranularity.Cumulative]: RAQIV2MetricGranularity.None,
};

/**
 * Parse date range type from query param, returning undefined if invalid or not set.
 */
export function parseRangeType(value: ParsedQueryParam): RAQIV2DateRangeType | undefined {
  if (!value || typeof value !== 'string') {
    return undefined;
  }
  if (isValidEnumValue(RAQIV2DateRangeType, value)) {
    return value;
  }
  return undefined;
}

/**
 * Parse breakdown dimensions from query param.
 *
 * Returns:
 *   - `undefined` when the param is absent (callers should apply defaults)
 *   - `[]` when the param is the explicit "None" sentinel, or when only
 *     unsupported dimensions are present
 *   - the supported dimensions otherwise
 */
export function parseBreakdown(value: ParsedQueryParam): TRAQIV2Dimension[] | undefined {
  if (!value) {
    return undefined;
  }
  if (Array.isArray(value)) {
    if (value.length === 1 && value[0] === BREAKDOWN_NONE_SENTINEL) {
      return [];
    }
    const parsed = value.filter((dim): dim is TRAQIV2Dimension => isSupportedDimension(dim));
    return parsed.length > 0 ? parsed : [];
  }
  if (value === BREAKDOWN_NONE_SENTINEL) {
    return [];
  }
  if (isSupportedDimension(value)) {
    return [value];
  }
  return [];
}

/**
 * Parse granularity from query param, returning undefined if not set or invalid.
 */
export function parseGranularity(value: ParsedQueryParam): TUIGranularity | undefined {
  if (!value || typeof value !== 'string') {
    return undefined;
  }
  if (isValidEnumValue(QueryParamGranularity, value)) {
    return queryGranularityToUIGranularity[value];
  }
  return undefined;
}

/**
 * Parse single date type from query param.
 */
export function parseSingleDateType(value: ParsedQueryParam): string | undefined {
  if (!value || typeof value !== 'string') {
    return undefined;
  }
  return value;
}
