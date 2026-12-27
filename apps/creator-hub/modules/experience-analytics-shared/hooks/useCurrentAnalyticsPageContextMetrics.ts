'use memo';

import { useMemo } from 'react';
import {
  RAQIV2Metric,
  RAQIV2UIMetric,
  type ConfiguredAnalyticsContextMetric,
} from '@rbx/creator-analytics/configured';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { useRAQIV2ConfigurablePageSurfaceContextMetricsOrNull } from '../components/RAQIV2/layout/RAQIV2ConfigurablePageContext';
import { deserializeComputedMetricFromQueryParam } from '../types/ComputedMetricQueryParam';

const metricParams = [AnalyticsQueryParams.Metric, AnalyticsQueryParams.ComputedMetric];

const resolveSingleMetric = (rawMetric: unknown): ConfiguredAnalyticsContextMetric | null => {
  if (typeof rawMetric !== 'string') {
    return null;
  }
  if (isValidEnumValue(RAQIV2Metric, rawMetric) || isValidEnumValue(RAQIV2UIMetric, rawMetric)) {
    // Keep UI / plain metric identity; DimensionValues resolves the catalog
    // default at the request boundary. Fanout-aware Explore Mode context
    // supplies already-resolved API metrics via SourceMetricContextProvider.
    return rawMetric;
  }
  return null;
};

const resolveComputedMetrics = (
  rawComputedMetric: string | undefined,
): Array<ConfiguredAnalyticsContextMetric> | null => {
  if (rawComputedMetric === undefined) {
    return null;
  }
  const parsed = deserializeComputedMetricFromQueryParam(rawComputedMetric);
  if (!parsed?.sources.length) {
    return null;
  }
  const seen = new Set<ConfiguredAnalyticsContextMetric>();
  const resolved: ConfiguredAnalyticsContextMetric[] = [];
  parsed.sources.forEach((source) => {
    const contextMetric = resolveSingleMetric(source.metric);
    if (contextMetric && !seen.has(contextMetric)) {
      seen.add(contextMetric);
      resolved.push(contextMetric);
    }
  });
  return resolved.length > 0 ? resolved : null;
};

const useCurrentAnalyticsPageContextMetrics =
  (): Array<ConfiguredAnalyticsContextMetric> | null => {
    const [queryParams] = useQueryParams(metricParams);
    const exploreModeQueryMetric = queryParams[AnalyticsQueryParams.Metric];
    const rawExploreModeQueryComputedMetric = queryParams[AnalyticsQueryParams.ComputedMetric];
    const exploreModeQueryComputedMetric =
      typeof rawExploreModeQueryComputedMetric === 'string'
        ? rawExploreModeQueryComputedMetric
        : undefined;
    const contextResult = useRAQIV2ConfigurablePageSurfaceContextMetricsOrNull();

    // The computed metric URL param encodes a formula whose `sources` carry the
    // metrics that were actually queried. Unpacking them here means a chart-level
    // dynamic filter (e.g., TransactionType) gets a well-defined metric context
    // for its options query when the user is in operations / equation-builder
    // mode — without the chart needing to wrap the drawer in a dedicated
    // SourceMetricContextProvider.
    const computedMetricResult = useMemo(
      () => resolveComputedMetrics(exploreModeQueryComputedMetric),
      [exploreModeQueryComputedMetric],
    );

    const exploreModeResult = useMemo((): Array<ConfiguredAnalyticsContextMetric> | null => {
      const contextMetric = resolveSingleMetric(exploreModeQueryMetric);
      return contextMetric ? [contextMetric] : null;
    }, [exploreModeQueryMetric]);

    const nonExploreModeResult = useMemo(() => {
      if (contextResult?.length) {
        return contextResult;
      }

      return null;
    }, [contextResult]);

    // Precedence: an explicitly-provided page surface context (set by
    // RAQIV2ConfigurablePageSurfaceContextProvider or SourceMetricContextProvider)
    // wins; otherwise prefer a computed-metric URL param (operations mode) over a
    // single-metric URL param (chart mode).
    return nonExploreModeResult ?? computedMetricResult ?? exploreModeResult;
  };

export default useCurrentAnalyticsPageContextMetrics;
