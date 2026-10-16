import type { AnalyticsQueryGatewayAPIQueryResult } from '@modules/clients/analytics/analyticsQueryGateway';
import { AntiCheatTrustLevel, mapTrustLevels } from '../antiCheatTrustLevels';
import type { AntiCheatImpactDay, AntiCheatImpactLevelValues } from './antiCheatImpact.types';
import { toUtcDay } from './antiCheatImpactDateRange';

// Values of the pipeline's `trust_level` dimension. Platforms without attestation support are
// reported as `unsupported`, which creators see as Unknown.
const PIPELINE_TRUST_LEVELS = new Map<string, AntiCheatTrustLevel>([
  ['full', AntiCheatTrustLevel.Full],
  ['standard', AntiCheatTrustLevel.Standard],
  ['none', AntiCheatTrustLevel.None],
  ['unsupported', AntiCheatTrustLevel.Unknown],
  ['unknown', AntiCheatTrustLevel.Unknown],
]);

type ParseAntiCheatImpactQueryResultsParams = {
  /** Daily active users broken down by trust level. */
  dau: AnalyticsQueryGatewayAPIQueryResult;
  /** Daily Robux spent broken down by trust level. */
  robux: AnalyticsQueryGatewayAPIQueryResult;
  /** The breakdown dimension identifying the trust level in both results. */
  trustLevelDimension: string;
  startDate: Date;
  endDate: Date;
};

/**
 * Merges the DAU and Robux query results into one entry per day in `[startDate, endDate)`.
 *
 * - A day that has data for some trust levels gets zeros for the others.
 * - A day with no data at all is omitted, so it shows as a gap and is left out of averages,
 *   instead of reading as zero players.
 * - Unrecognized trust level values are ignored.
 */
export const parseAntiCheatImpactQueryResults = ({
  dau,
  robux,
  trustLevelDimension,
  startDate,
  endDate,
}: ParseAntiCheatImpactQueryResultsParams): AntiCheatImpactDay[] => {
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const days = new Map<number, AntiCheatImpactDay>();

  const addResult = (
    result: AnalyticsQueryGatewayAPIQueryResult,
    field: keyof AntiCheatImpactLevelValues,
  ) => {
    (result.values ?? []).forEach((metricValue) => {
      const rawTrustLevel = metricValue.breakdownValue?.find(
        (breakdown) => breakdown.dimension === trustLevelDimension,
      )?.value;
      const trustLevel =
        rawTrustLevel === undefined
          ? undefined
          : PIPELINE_TRUST_LEVELS.get(rawTrustLevel.toLowerCase());
      if (trustLevel === undefined) {
        return;
      }
      (metricValue.dataPoints ?? []).forEach((dataPoint) => {
        const timeMs = dataPoint.time === undefined ? Number.NaN : Date.parse(dataPoint.time);
        if (Number.isNaN(timeMs)) {
          return;
        }
        const date = toUtcDay(timeMs);
        if (date < startMs || date >= endMs) {
          return;
        }
        const day = days.get(date) ?? {
          date,
          levels: mapTrustLevels(() => ({ dau: 0, robux: 0 })),
        };
        day.levels[trustLevel][field] += dataPoint.value ?? 0;
        days.set(date, day);
      });
    });
  };

  addResult(dau, 'dau');
  addResult(robux, 'robux');
  return [...days.values()].sort((a, b) => a.date - b.date);
};
