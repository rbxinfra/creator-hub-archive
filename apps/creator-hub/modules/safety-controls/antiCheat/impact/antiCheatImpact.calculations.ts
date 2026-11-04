import {
  ANTI_CHEAT_TRUST_LEVELS,
  type AntiCheatTrustLevel,
  type BlockedTrustLevels,
} from '../antiCheatTrustLevels';
import type { AntiCheatImpactDay, AntiCheatImpactLevelValues } from './antiCheatImpact.types';

/** The impact chart's tabs. Each tab's KPI summarizes the chart it shows. */
export enum AntiCheatImpactTab {
  Dau = 'dau',
  Share = 'share',
  Revenue = 'revenue',
}

export type AntiCheatImpactKpis = {
  /** Average daily active users across the window from the levels that aren't left out. */
  avgDauAfterBlocking: number;
  /** Share of all DAU from the levels that aren't left out, from 0 to 1. */
  shareOfDauKept: number;
  /** Average 28-day Robux of the kept levels across the window. 0 or positive. */
  avgRobuxAfterBlocking: number;
};

const sumLevels = (
  day: AntiCheatImpactDay,
  field: keyof AntiCheatImpactLevelValues,
  shouldInclude: (level: AntiCheatTrustLevel) => boolean = () => true,
): number =>
  ANTI_CHEAT_TRUST_LEVELS.reduce(
    (sum, level) => (shouldInclude(level) ? sum + day.levels[level][field] : sum),
    0,
  );

/** Returns `null` when there's nothing to summarize (no days, or no players). */
export const computeAntiCheatImpactKpis = (
  days: readonly AntiCheatImpactDay[],
  blockedTrustLevels: BlockedTrustLevels,
): AntiCheatImpactKpis | null => {
  const isKept = (level: AntiCheatTrustLevel) => !blockedTrustLevels[level];
  const totals = days.reduce(
    (acc, day) => ({
      totalDau: acc.totalDau + sumLevels(day, 'dau'),
      keptDau: acc.keptDau + sumLevels(day, 'dau', isKept),
      keptRobux: acc.keptRobux + sumLevels(day, 'robux', isKept),
    }),
    { totalDau: 0, keptDau: 0, keptRobux: 0 },
  );
  if (days.length === 0 || totals.totalDau === 0) {
    return null;
  }

  const shareOfDauKept = totals.keptDau / totals.totalDau;
  return {
    avgDauAfterBlocking: totals.keptDau / days.length,
    shareOfDauKept,
    // Each day's Robux is already a 28-day total, so average across days instead of summing.
    avgRobuxAfterBlocking: totals.keptRobux / days.length,
  };
};

export type AntiCheatImpactSeriesKey = 'total' | AntiCheatTrustLevel;

export type AntiCheatImpactSeriesSpec = {
  key: AntiCheatImpactSeriesKey;
  dataPoints: Array<[number, number | null]>;
};

/**
 * The chart's series for a tab. Left-out trust levels aren't plotted. The order is fixed so palette
 * colors stay stable as levels are left out. On the DAU and revenue tabs, the total line is the
 * total of the remaining levels, so the tab's KPI summarizes it. The share tab shows each remaining level's share of daily DAU and has no total
 * line.
 */
export const buildAntiCheatImpactSeries = (
  days: readonly AntiCheatImpactDay[],
  blockedTrustLevels: BlockedTrustLevels,
  tab: AntiCheatImpactTab,
): AntiCheatImpactSeriesSpec[] => {
  const keptLevels = ANTI_CHEAT_TRUST_LEVELS.filter((level) => !blockedTrustLevels[level]);

  if (tab === AntiCheatImpactTab.Share) {
    return keptLevels.map((level) => ({
      key: level,
      dataPoints: days.map((day): [number, number | null] => {
        const totalDau = sumLevels(day, 'dau');
        return [day.date, totalDau === 0 ? null : day.levels[level].dau / totalDau];
      }),
    }));
  }

  const field = tab === AntiCheatImpactTab.Revenue ? 'robux' : 'dau';
  return [
    {
      key: 'total',
      dataPoints: days.map((day): [number, number | null] => [
        day.date,
        sumLevels(day, field, (level) => !blockedTrustLevels[level]),
      ]),
    },
    ...keptLevels.map((level) => ({
      key: level,
      dataPoints: days.map((day): [number, number | null] => [day.date, day.levels[level][field]]),
    })),
  ];
};
