import { useCallback, useMemo, useState } from 'react';
import { RAQIV2MetricGranularity } from '@rbx/creator-hub-analytics-config';
import type { GenericTablePaginationSpec } from '@modules/charts-generic/tables/GenericTablePagination';
import { millisecondsInInterval } from '@modules/charts-generic/utils/granularityUtils';

const emptyFunction = () => {};
const emptyArray: number[] = [];

export const cohortTimeIntervals = [
  RAQIV2MetricGranularity.OneDay,
  RAQIV2MetricGranularity.OneWeek,
] as const;
export type CohortTimeInterval = (typeof cohortTimeIntervals)[number];

const useRetentionCohortPagination = ({
  startTime,
  endTime,
  granularity,
  pageSize = 10,
}: {
  startTime: Date;
  endTime: Date;
  granularity: RAQIV2MetricGranularity;
  pageSize?: number;
}): GenericTablePaginationSpec => {
  'use memo';

  // Reset to the first page whenever the granularity changes. Setting state
  // during render is the React-recommended alternative to a reset effect:
  // the update commits immediately, before anything else can observe the
  // stale page.
  const [paginationState, setPaginationState] = useState(() => ({
    granularity,
    page: 0,
  }));
  if (paginationState.granularity !== granularity) {
    setPaginationState({ granularity, page: 0 });
  }
  // Single source of truth for the granularity-reset rule: the current page
  // only counts when it belongs to the active granularity; anything else is
  // the first page. Shared by the render-phase reset, the reported page, and
  // both pagination callbacks. Memoized so the pagination callbacks keep a
  // stable identity across renders.
  const firstPageForGranularity = useCallback(
    (prev: { granularity: RAQIV2MetricGranularity; page: number }) =>
      prev.granularity === granularity ? prev.page : 0,
    [granularity],
  );
  // Handles the discarded pre-reset pass: after the render-phase setState
  // above, this render still finishes with the stale state, so keep the
  // reported page consistent for the remainder of this throwaway pass.
  const page = firstPageForGranularity(paginationState);

  const onNextPage = useCallback(() => {
    setPaginationState((prev) => ({
      granularity,
      page: firstPageForGranularity(prev) + 1,
    }));
  }, [firstPageForGranularity, granularity]);
  const onPreviousPage = useCallback(() => {
    setPaginationState((prev) => ({
      granularity,
      page: Math.max(0, firstPageForGranularity(prev) - 1),
    }));
  }, [firstPageForGranularity, granularity]);

  const total = useMemo(() => {
    const timeIntervalMs = millisecondsInInterval(granularity);
    const totalMs = endTime.getTime() - startTime.getTime();
    return Math.floor(totalMs / timeIntervalMs);
  }, [endTime, startTime, granularity]);

  const pagination = useMemo(
    () => ({
      page,
      total,
      pageSize,
      pageSizeOptions: emptyArray,
      setPageSize: emptyFunction,
      onNextPage,
      onPreviousPage,
      hasNext: (page + 1) * pageSize < total,
      hasPrevious: page > 0,
    }),
    [onNextPage, onPreviousPage, page, pageSize, total],
  );

  return pagination;
};

export default useRetentionCohortPagination;
