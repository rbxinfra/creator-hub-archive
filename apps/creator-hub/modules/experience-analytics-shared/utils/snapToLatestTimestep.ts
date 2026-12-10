import {
  snapToLatestEndTime as coreSnapToLatestEndTime,
  snapToLatestStartTime as coreSnapToLatestStartTime,
} from '@rbx/creator-analytics/core';
import type { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';

const DEFAULT_END_OPTIONS = { snapToNext: false } as const;

export const snapToLatestStartTime = (
  timestamp: Date,
  granularity: RAQIV2MetricGranularity,
): Date => coreSnapToLatestStartTime(timestamp, granularity);

export const snapToLatestEndTime = (
  timestamp: Date,
  granularity: RAQIV2MetricGranularity,
  options: { snapToNext: boolean } = DEFAULT_END_OPTIONS,
): Date => coreSnapToLatestEndTime(timestamp, granularity, options);
