import { priorCoreDate, priorCoreTimestamp } from '@rbx/creator-analytics/core';
import type { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import type { Timestamp } from '../charts/types/TimeSeriesTypes';

const toTimestamp = (ms: number): Timestamp =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- branding UTC epoch ms into nominal Timestamp
  ms as Timestamp;

const priorTimestamp = (cur: Timestamp, granularity: RAQIV2MetricGranularity): Timestamp =>
  toTimestamp(priorCoreTimestamp(cur, granularity));

export const priorDate = (cur: Date, granularity: RAQIV2MetricGranularity): Date =>
  priorCoreDate(cur, granularity);

export default priorTimestamp;
