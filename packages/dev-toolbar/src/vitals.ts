import { useEffect, useState } from 'react';
import { labels } from './labels';
import type { ToolbarMetric } from './types';

/** A route's web vitals in seconds; a missing value has no samples. */
export type Vitals = Partial<Record<'lcp' | 'ttfb' | 'pageSettled', number>>;

/** A page's vitals and 7-day view count from barista-telemetry-api. */
export type PageTelemetry = Vitals & { pageViews?: number };

/** `values` is set once the route's telemetry loads. */
export type PageTelemetryState = {
  status: 'notDeployed' | 'loading' | 'loaded' | 'unavailable';
  values?: PageTelemetry;
};

// barista-telemetry-api metric names; vitals are p75 seconds over the window.
const METRICS = {
  lcp: 'lcp_p75',
  ttfb: 'ttfb_p75',
  pageSettled: 'page_settled_p75',
  pageViews: 'page_views',
} as const;
const TIMEOUT_MS = 3000;

// `null`, `NaN`, and anything else that isn't a finite number read as no samples.
const finite = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

/**
 * The route's 7-day telemetry from barista-telemetry-api at `baseUrl`. Without a base URL it's
 * `notDeployed`; a failed request (off VPN, or the API is down) is `unavailable`.
 */
export function usePageTelemetry(baseUrl: string | undefined, route: string): PageTelemetryState {
  const url =
    baseUrl &&
    `${baseUrl}/v1/query?${new URLSearchParams({
      names: Object.values(METRICS).join(','),
      path: route,
      window: '7d',
    }).toString()}`;
  const [result, setResult] = useState<{ url: string; telemetry: PageTelemetry | null }>();
  useEffect(() => {
    if (!url) {
      return undefined;
    }
    let active = true;
    // A plain GET, with no custom headers or credentials, so the browser skips the CORS preflight.
    void fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })
      .then(async (response): Promise<PageTelemetry | null> => {
        if (!response.ok) {
          return null;
        }
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The API returns a flat object of numbers or null per metric; other shapes throw or read as no samples.
        const values = (await response.json()) as Record<string, unknown>;
        return {
          lcp: finite(values[METRICS.lcp]),
          ttfb: finite(values[METRICS.ttfb]),
          pageSettled: finite(values[METRICS.pageSettled]),
          pageViews: finite(values[METRICS.pageViews]),
        };
      })
      .catch(() => null)
      .then((telemetry) => {
        if (active) {
          setResult({ url, telemetry });
        }
      });
    return () => {
      active = false;
    };
  }, [url]);
  if (!url) {
    return { status: 'notDeployed' };
  }
  // A result for the previous route is stale: the new one is still loading.
  if (result?.url !== url) {
    return { status: 'loading' };
  }
  return result.telemetry
    ? { status: 'loaded', values: result.telemetry }
    : { status: 'unavailable' };
}

// Core Web Vitals bands (web.dev): good at or below the first bound, poor above the second.
const bands = { lcp: [2.5, 4], ttfb: [0.8, 1.8] } as const;
// A banded value's status is the number of bounds it's above.
const bandStatuses = ['success', 'warning', 'alert'] as const;

/**
 * Summary cards for LCP, TTFB, and page-settled time; page settled has no target yet. Without
 * `vitals` (loading or unavailable), each card shows a placeholder beside its target.
 */
export function vitalMetrics(vitals: Vitals | undefined): ToolbarMetric[] {
  return (
    [
      [labels.lcp, vitals?.lcp, labels.lcpTarget, bands.lcp],
      [labels.ttfb, vitals?.ttfb, labels.ttfbTarget, bands.ttfb],
      [labels.pageSettled, vitals?.pageSettled, labels.noTarget, undefined],
    ] as const
  ).map(([name, value, target, band]) => {
    if (value === undefined) {
      return { name, value: '—', target: vitals ? labels.noSamples : target, status: 'neutral' };
    }
    return {
      name,
      value: value < 1 ? `${Math.round(value * 1000)}ms` : `${value.toFixed(1)}s`,
      target,
      status: band ? bandStatuses[band.filter((bound) => value > bound).length] : 'neutral',
    };
  });
}
