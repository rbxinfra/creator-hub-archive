import { useCallback, useMemo, useState } from 'react';

type LocalPaginatedAdapterOptions = {
  /** Owns the page size outside the hook, e.g. to persist it; `initialPageSize` is then unused. */
  readonly pageSize?: number;
  readonly onPageSizeChange?: (pageSize: number) => void;
  /**
   * Zero-based page to open on, e.g. to return to where a list was left. When the hook starts on an
   * empty list, as a table does while its rows load, this is read when the first data arrives, so
   * the owner can still change it in the meantime. Lands on the last page when the rows no longer
   * reach it.
   */
  readonly initialPage?: number;
  /**
   * Starts the list again from the first page when it changes, e.g. the filters its rows were
   * queried with. Without it, any new data starts from the first page; with it, new data under the
   * same key, such as a refetch of the same query, stays on its page.
   */
  readonly resetKey?: unknown;
};

const getLastPage = (total: number, pageSize: number) =>
  Math.max(0, Math.ceil(total / pageSize) - 1);

// Create fake pagination with local data
const useLocalPaginatedAdapter = <T>(
  data: T[],
  initialPageSize = 10,
  {
    pageSize: controlledPageSize,
    onPageSizeChange,
    initialPage = 0,
    resetKey,
  }: LocalPaginatedAdapterOptions = {},
) => {
  const [uncontrolledPageSize, setUncontrolledPageSize] = useState(initialPageSize);
  const pageSize = controlledPageSize ?? uncontrolledPageSize;
  const dataSetKey = resetKey ?? data;
  const [page, setPage] = useState(() => Math.min(initialPage, getLastPage(data.length, pageSize)));
  const [isAwaitingFirstData, setIsAwaitingFirstData] = useState(data.length === 0);
  const [pagedData, setPagedData] = useState(data);
  const [pagedDataSetKey, setPagedDataSetKey] = useState(dataSetKey);
  const [pagedPageSize, setPagedPageSize] = useState(pageSize);

  // Adjusting during render rather than in an effect skips a frame of the stale page. A new data set
  // starts again from the first page, unless it replaces the empty list the hook started on; new
  // rows in the same data set stay on their page; a new page size, wherever it was set, keeps the
  // first visible row in view.
  if (pagedData !== data || pagedDataSetKey !== dataSetKey) {
    const lastPage = getLastPage(data.length, pageSize);
    setPagedData(data);
    setPagedDataSetKey(dataSetKey);
    setPagedPageSize(pageSize);
    setIsAwaitingFirstData(false);
    if (isAwaitingFirstData) {
      setPage(Math.min(initialPage, lastPage));
    } else {
      setPage(pagedDataSetKey === dataSetKey ? Math.min(page, lastPage) : 0);
    }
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
