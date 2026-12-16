'use memo';

import { useCallback, useMemo } from 'react';
import { SeriesDataTypes } from '@rbx/analytics-ui';
import {
  RAQIV2MetricGranularity,
  RAQIV2MetricToSupportedDimensions,
} from '@rbx/creator-analytics/configured';
import type { FormattedText } from '@modules/analytics-translations/types';
import type { ChartSummaryItemSpec } from '@modules/charts-generic/charts/ChartSummaryItem';
import getTypeLegendDescription from '@modules/charts-generic/charts/TimeSeriesRangeAnnotationLegend';
import type {
  SplineChartTimeSeriesNamedData,
  TimeSeriesSplineChartSpec,
} from '@modules/charts-generic/charts/types/TimeSeriesSplineChartTypes';
import { noSummarySpec } from '../adapters/genericRAQIV2ChartSummaryAdapter';
import genericRAQIV2TimeSeriesDoubleMetricSummaryAdapter from '../adapters/genericRAQIV2TimeSeriesDoubleMetricSummaryAdapter';
import genericRAQIV2TimeSeriesSplineChartAdapter from '../adapters/genericRAQIV2TimeSeriesSplineChartAdapter';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import { useRAQIV2Client } from '../context/RAQIV2ClientProvider';
import type { RAQIV2CompoundDoubleMetricSummaryType } from '../enums/RAQIV2SummaryType';
import type { QuotaConfig } from '../types/RAQIV2ChartConfig';
import type RAQIV2ChartSpec from '../types/RAQIV2ChartSpec';
import type { RAQIV2TranslationDependencies } from '../types/RAQIV2DimensionRenderer';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import makeRAQIV2Request, { type FetchComparisonOptions } from '../utils/makeRAQIV2Request';
import { hasChartBreakdown } from '../utils/metricVariant';
import { maybeThrowRAQIV2InternalException } from '../utils/RAQIV2InternalException';
import { getLatestAnalyticsQueryError } from './analyticsQueryResultAdapters';
import type { AnalyticsQueryRetryState } from './analyticsQueryTypes';
import { applyStaticQuotaToChart, type StaticQuotaConfig } from './applyStaticQuotaToChart';
import { makeAnalyticsDomainRequest } from './makeAnalyticsDomainRequest';
import useAnalyticsDomainRequestPath from './useAnalyticsDomainRequestPath';
import useAnalyticsQuery from './useAnalyticsQuery';
import useApiRequest from './useApiRequest';
import useRAQIV2TranslationDependencies from './useRAQIV2TranslationDependencies';

export type AnalyticsQuotaProps = {
  mainSpec: RAQIV2ChartSpec;
  mainChart: TimeSeriesSplineChartSpec;
  summarySpec: RAQIV2CompoundDoubleMetricSummaryType[];
  quotaConfig: QuotaConfig | undefined;
  fetchComparison?: FetchComparisonOptions;
  inRoundedComparisonChipContext?: boolean;
  ignoreCache?: boolean;
  showQuotaWithBreakdown?: boolean;
};

const AnalyticsQuotaQueryKeyRoot = ['analytics', 'quota', 1] as const;

/**
 * `FormattedText` is a nominal brand with no runtime distinction from
 * `string`. A single `as` here keeps the rest of the hook brand-cast-free.
 */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- branding a plain string into the FormattedText nominal type
const toFormattedText = (value: string): FormattedText => value as FormattedText;

const getQuotaLegendName = (
  translationDependencies: RAQIV2TranslationDependencies,
): FormattedText => {
  const description = getTypeLegendDescription(
    SeriesDataTypes.Quota,
    translationDependencies.translate,
  );
  return description ?? toFormattedText('');
};

const decorateQuotaSeries = (
  series: SplineChartTimeSeriesNamedData[],
  translationDependencies: RAQIV2TranslationDependencies,
) => {
  return series
    .filter((s) => s.type !== SeriesDataTypes.Comparison)
    .map((s) => ({
      ...s,
      type: SeriesDataTypes.Quota,
      name: getQuotaLegendName(translationDependencies),
    }));
};

export const useAnalyticsQuota = ({
  mainSpec,
  mainChart,
  summarySpec,
  quotaConfig,
  fetchComparison,
  inRoundedComparisonChipContext,
  ignoreCache,
  showQuotaWithBreakdown = false,
}: AnalyticsQuotaProps): {
  chartWithQuota: TimeSeriesSplineChartSpec;
  quotaSummary: ChartSummaryItemSpec[];
  quotaRetry?: AnalyticsQueryRetryState;
} => {
  const translationDependencies = useRAQIV2TranslationDependencies();
  const { isEligible } = useAnalyticsRequestEligibility();
  const path = useAnalyticsDomainRequestPath();
  const { client, clearCache } = useRAQIV2Client(path === 'query' || !!ignoreCache);

  const quotaMetric = quotaConfig?.type === 'Metric' ? quotaConfig.metric : undefined;
  const staticQuotaConfig: StaticQuotaConfig | undefined =
    quotaConfig?.type === 'Static' ? quotaConfig : undefined;

  const quotaSpec = useMemo(() => {
    if (
      !quotaMetric ||
      mainChart.series.length === 0 ||
      (!showQuotaWithBreakdown && hasChartBreakdown(mainSpec.breakdown, mainSpec.metricVariant))
    ) {
      // By default, mirror benchmark behavior and suppress aggregate quotas
      // for breakdown charts. Explicit opt-in supports charts where one
      // shared quota applies to every displayed breakdown series.
      return null;
    }
    const quotaFilter = mainSpec.filter?.filter((filterDimension) =>
      RAQIV2MetricToSupportedDimensions[quotaMetric].includes(filterDimension.dimension),
    );
    return {
      // breakdown not supported for quota metric
      resource: mainSpec.resource,
      metric: quotaMetric,
      filter: quotaFilter,
      timeSpec: mainSpec.timeSpec,
      granularity: mainSpec.granularity,
      // We don't need to use the page-wide time axis here since quotas are never shown on their own
      timeAxisBounds: null,
    };
  }, [quotaMetric, mainSpec, mainChart, showQuotaWithBreakdown]);

  const quotaRequestOptions = useMemo(
    () => ({
      fetchComparison,
    }),
    [fetchComparison],
  );

  const makeQuotaRequest = useCallback(async () => {
    if (!quotaSpec) {
      return null;
    }
    maybeThrowRAQIV2InternalException(quotaSpec.resource, 'makeQuotaRequest');
    return makeRAQIV2Request(quotaSpec, client, quotaRequestOptions);
  }, [client, quotaRequestOptions, quotaSpec]);

  const legacy = useApiRequest(makeQuotaRequest, {
    clearDataOnForbidden: true,
    enabled: isEligible && path === 'legacy',
    invalidateCache: ignoreCache ? clearCache : undefined,
  });

  const quotaQuery = useAnalyticsQuery({
    definition: {
      keyRoot: AnalyticsQuotaQueryKeyRoot,
      ignoreCache,
      execute: async ({ spec, options }, context): Promise<RAQIV2QueryResponses | null> => {
        if (!spec) {
          return null;
        }
        maybeThrowRAQIV2InternalException(spec.resource, 'makeQuotaRequest');
        return makeAnalyticsDomainRequest(spec, client, options, context);
      },
    },
    input: { spec: quotaSpec, options: quotaRequestOptions },
    enabled: path === 'query' && isEligible && quotaSpec !== null && !quotaSpec.resource.isLoading,
  });
  const quotaError = path === 'query' ? getLatestAnalyticsQueryError(quotaQuery) : null;
  const data = path === 'query' ? quotaQuery.data : legacy.data;

  const quotaProjection = useMemo(() => {
    // Static-value quota: delegate to the pure projection helper. No fetch,
    // no double-metric summary — see `applyStaticQuotaToChart` for the
    // suppression rules.
    if (staticQuotaConfig !== undefined) {
      return applyStaticQuotaToChart({
        mainChart,
        breakdown: mainSpec.breakdown,
        config: staticQuotaConfig,
        translationDependencies,
      });
    }

    if (!mainChart || !quotaSpec || !data) {
      return { chartWithQuota: mainChart, quotaSummary: [] };
    }
    const { chart } = genericRAQIV2TimeSeriesSplineChartAdapter({
      responses: data,
      spec: quotaSpec,
      translationDependencies,
      granularity: quotaSpec.granularity ?? RAQIV2MetricGranularity.OneDay,
      showComparisonInChart: true,
      summarySpec: noSummarySpec,
    });

    const quotaSeries = decorateQuotaSeries(chart.series, translationDependencies);
    const summary =
      mainChart.series.length === 0 || chart.series.length === 0
        ? []
        : genericRAQIV2TimeSeriesDoubleMetricSummaryAdapter({
            spec: mainSpec,
            charts: [mainChart, chart],
            translationDependencies,
            granularity: quotaSpec.granularity ?? RAQIV2MetricGranularity.OneDay,
            summarySpec,
            numberContextMetadata: { chartSpec: mainSpec, inRoundedComparisonChipContext },
          });

    const mainSeriesWithoutComparison = mainChart.series.filter(
      (s) => s.type !== SeriesDataTypes.Comparison,
    );
    return {
      chartWithQuota: {
        ...mainChart,
        series: [...mainSeriesWithoutComparison, ...quotaSeries],
      },
      quotaSummary: summary,
    };
  }, [
    data,
    inRoundedComparisonChipContext,
    mainChart,
    mainSpec,
    quotaSpec,
    staticQuotaConfig,
    summarySpec,
    translationDependencies,
  ]);
  return useMemo(
    () => ({
      ...quotaProjection,
      quotaRetry:
        quotaError && quotaError.kind !== 'forbidden'
          ? { refresh: quotaQuery.refresh, isRefreshing: quotaQuery.isRefreshing }
          : undefined,
    }),
    [quotaProjection, quotaError, quotaQuery.refresh, quotaQuery.isRefreshing],
  );
};
