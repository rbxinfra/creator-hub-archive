import {
  type AnalyticsGranularity,
  priorCoreDate,
  priorCoreTimestamp,
} from '@rbx/creator-analytics/core';
import type { Timestamp } from '../charts/types/TimeSeriesTypes';

const toTimestamp = (ms: number): Timestamp =>
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- branding UTC epoch ms into nominal Timestamp
  ms as Timestamp;

const priorTimestamp = (cur: Timestamp, granularity: AnalyticsGranularity): Timestamp =>
  toTimestamp(priorCoreTimestamp(cur, granularity));

export const priorDate = (cur: Date, granularity: AnalyticsGranularity): Date =>
  priorCoreDate(cur, granularity);

export default priorTimestamp;
