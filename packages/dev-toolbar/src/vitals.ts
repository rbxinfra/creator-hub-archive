import { labels } from './labels';
import type { ToolbarMetric } from './types';

/** A route's web vitals in seconds; a missing value has no samples. */
export type Vitals = Partial<Record<'lcp' | 'ttfb' | 'pageSettled', number>>;

// Core Web Vitals bands (web.dev): good at or below the first bound, poor above the second.
const bands = { lcp: [2.5, 4], ttfb: [0.8, 1.8] } as const;

function status(value: number, band?: readonly [number, number]): ToolbarMetric['status'] {
  if (!band) {
    return 'neutral';
  }
  return value <= band[0] ? 'success' : value <= band[1] ? 'warning' : 'alert';
}

const formatSeconds = (value: number) =>
  value < 1 ? `${Math.round(value * 1000)}ms` : `${value.toFixed(1)}s`;

/** Summary cards for LCP, TTFB, and page-settled time; page settled has no target yet. */
export function vitalMetrics(vitals: Vitals): ToolbarMetric[] {
  return (
    [
      [labels.lcp, vitals.lcp, labels.lcpTarget, bands.lcp],
      [labels.ttfb, vitals.ttfb, labels.ttfbTarget, bands.ttfb],
      [labels.pageSettled, vitals.pageSettled, labels.noTarget, undefined],
    ] as const
  ).map(([name, value, target, band]) =>
    value === undefined
      ? { name, value: '—', target: labels.noSamples, status: 'neutral' }
      : { name, value: formatSeconds(value), target, status: status(value, band) },
  );
}
