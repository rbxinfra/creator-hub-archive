import { useCallback, useMemo } from 'react';
import { useRouter, type NextRouter } from 'next/router';
import {
  AnalyticsDateRangeType,
  AnalyticsGranularity,
  getCoreFilterQueryKey,
  parseCoreQueryParamsToFilters,
} from '@rbx/creator-analytics/core';
import type {
  AnalyticsSurfaceBinding,
  AnalyticsSurfaceSelection,
} from '@rbx/creator-analytics/sdui';
import AnalyticsQueryParams from '@modules/charts-generic/enums/AnalyticsQueryParams';
import { isQueryEquivalent } from '@modules/miscellaneous/hooks/useQueryParams';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import {
  BREAKDOWN_NONE_SENTINEL,
  parseAnnotations,
  parseTimestamp,
} from '../context/rawQueryParams/sharedQueryParams';
import { uiGranularityToQueryGranularity } from '../exploreMode/chartNavigationParams';

const filterPrefix = getCoreFilterQueryKey('');

// Parse without a configured catalog. The target scope validates dimensions and
// values against the hydrated template before exposing them to controls or queries.
export function readSduiSelection(query: NextRouter['query']): AnalyticsSurfaceSelection {
  const range = query[AnalyticsQueryParams.RangeType];
  const breakdown = query[AnalyticsQueryParams.Breakdown];
  const granularity = query[AnalyticsQueryParams.Granularity];
  return {
    rangeType:
      typeof range === 'string' && isValidEnumValue(AnalyticsDateRangeType, range)
        ? range
        : undefined,
    minTime: parseTimestamp(query[AnalyticsQueryParams.MinTime]),
    maxTime: parseTimestamp(query[AnalyticsQueryParams.MaxTime]),
    granularity: Object.values(AnalyticsGranularity).find(
      (value) => uiGranularityToQueryGranularity[value] === granularity,
    ),
    breakdown: breakdown
      ? [breakdown].flat().filter((id) => id !== BREAKDOWN_NONE_SENTINEL)
      : undefined,
    annotations:
      parseAnnotations(query[AnalyticsQueryParams.Annotation]) ??
      parseAnnotations(query[AnalyticsQueryParams.FilterAnnotation]),
    filters: parseCoreQueryParamsToFilters(
      query,
      (key) =>
        key.startsWith(filterPrefix) && key !== AnalyticsQueryParams.FilterAnnotation
          ? key.slice(filterPrefix.length)
          : undefined,
      'Place',
    ),
  };
}

export function writeSduiSelection(
  query: NextRouter['query'],
  patch: AnalyticsSurfaceSelection,
  filterDimensions: readonly string[] = [],
) {
  const next = { ...query };
  if (patch.rangeType) {
    next[AnalyticsQueryParams.RangeType] = patch.rangeType;
    delete next[AnalyticsQueryParams.MinTime];
    delete next[AnalyticsQueryParams.MaxTime];
    if (patch.rangeType === AnalyticsDateRangeType.Custom) {
      if (patch.minTime != null) {
        next[AnalyticsQueryParams.MinTime] = String(patch.minTime);
      }
      if (patch.maxTime != null) {
        next[AnalyticsQueryParams.MaxTime] = String(patch.maxTime);
      }
    }
  }
  if (patch.granularity) {
    next[AnalyticsQueryParams.Granularity] = uiGranularityToQueryGranularity[patch.granularity];
  }
  if (patch.breakdown) {
    next[AnalyticsQueryParams.Breakdown] = patch.breakdown.length
      ? [...patch.breakdown]
      : BREAKDOWN_NONE_SENTINEL;
  }
  if (patch.annotations) {
    next[AnalyticsQueryParams.Annotation] = [...patch.annotations];
    delete next[AnalyticsQueryParams.FilterAnnotation];
  }
  if (patch.filters) {
    for (const dimension of filterDimensions) {
      const key = getCoreFilterQueryKey(dimension);
      const values = patch.filters.find((entry) => entry.dimension === dimension)?.values;
      if (values?.length) {
        next[key] = values;
      } else {
        delete next[key];
      }
    }
  }
  return next;
}

export default function useSduiAnalyticsUrlState(): AnalyticsSurfaceBinding | undefined {
  const router = useRouter();
  const value = useMemo(() => readSduiSelection(router.query), [router.query]);
  const onChange = useCallback<AnalyticsSurfaceBinding['onChange']>(
    (patch, dimensions) => {
      const query = writeSduiSelection(router.query, patch, dimensions);
      if (isQueryEquivalent(router.query, query)) {
        return;
      }
      const hash = router.asPath.split('#')[1];
      void router.push({ pathname: router.pathname, query, hash }, undefined, {
        scroll: false,
        shallow: true,
      });
    },
    [router],
  );
  return useMemo(
    () => (router.isReady ? { value, onChange } : undefined),
    [router.isReady, value, onChange],
  );
}
