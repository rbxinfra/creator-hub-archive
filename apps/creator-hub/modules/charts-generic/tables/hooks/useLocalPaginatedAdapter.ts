import { useCallback, useMemo, useState } from 'react';

type LocalPaginatedAdapterOptions = {
  /** Owns the page size outside the hook, e.g. to persist it; `initialPageSize` is then unused. */
  readonly pageSize?: number;
  readonly onPageSizeChange?: (pageSize: number) => void;
};

// Create fake pagination with local data
const useLocalPaginatedAdapter = <T>(
  data: T[],
  initialPageSize = 10,
  { pageSize: controlledPageSize, onPageSizeChange }: LocalPaginatedAdapterOptions = {},
) => {
  const [page, setPage] = useState(0);
  const [uncontrolledPageSize, setUncontrolledPageSize] = useState(initialPageSize);
  const pageSize = controlledPageSize ?? uncontrolledPageSize;
  const [pagedData, setPagedData] = useState(data);
  const [pagedPageSize, setPagedPageSize] = useState(pageSize);

  // Adjusting during render rather than in an effect skips a frame of the stale page. New data
  // starts again from the first page; a new page size, wherever it was set, keeps the first visible
  // row in view.
  if (pagedData !== data) {
    setPagedData(data);
    setPagedPageSize(pageSize);
    setPage(0);
  } else if (pagedPageSize !== pageSize) {
    setPagedPageSize(pageSize);
    setPage(Math.floor((page * pagedPageSize) / pageSize));
  }

  const paginatedData = useMemo(() => {
    const start = page * pageSize;
    const end = start + pageSize;
    return data.slice(start, end);
  }, [data, page, pageSize]);

  const total = useMemo(() => data.length, [data]);

  const onNextPage = useCallback(() => {
    setPage((prev) => prev + 1);
  }, []);

  const onPreviousPage = useCallback(() => {
    setPage((prev) => Math.max(0, prev - 1));
  }, []);

  const setPageSizeCallback = useCallback(
    (newPageSize: number) => {
      setUncontrolledPageSize(newPageSize);
      onPageSizeChange?.(newPageSize);
    },
    [onPageSizeChange],
  );

  const hasNext = useMemo(() => page * pageSize + pageSize < total, [page, pageSize, total]);

  const hasPrevious = useMemo(() => page > 0, [page]);

  return {
    paginatedData,
    page,
    pageSize,
    total,
    onNextPage,
    onPreviousPage,
    setPageSize: setPageSizeCallback,
    hasNext,
    hasPrevious,
  };
};

export default useLocalPaginatedAdapter;
