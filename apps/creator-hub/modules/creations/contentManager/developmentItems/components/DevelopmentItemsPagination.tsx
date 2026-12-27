import type { FunctionComponent } from 'react';
import { useCallback, useMemo, useRef } from 'react';
import { TablePagination } from '@rbx/foundation-ui';

export type DevelopmentItemsPaginationLabels = {
  firstPage: string;
  lastPage: string;
  nextPage: string;
  previousPage: string;
  range: (start: number, end: number, total: number, hasNextPage: boolean) => string;
  rowsPerPage: string;
};

export type DevelopmentItemsPaginationProps = {
  hasNextPage: boolean;
  itemCount: number;
  labels: DevelopmentItemsPaginationLabels;
  onPageChange: (page: number, pageToken?: string) => void;
  onRowsPerPageChange: (rowsPerPage: number) => void;
  page: number;
  pageSize: number;
  pageTokens: ReadonlyMap<number, string | undefined>;
  rowsPerPageOptions: readonly number[];
};

const getEstimatedTotalRows = (
  page: number,
  pageSize: number,
  itemCount: number,
  hasNextPage: boolean,
) => {
  // Without at least one row on this page, TablePagination clamps it to the previous page.
  const pageEnd = page * pageSize + Math.max(1, itemCount);
  return hasNextPage ? Math.max((page + 2) * pageSize - 1, pageEnd) : pageEnd;
};

const DevelopmentItemsPagination: FunctionComponent<DevelopmentItemsPaginationProps> = ({
  hasNextPage,
  itemCount,
  labels,
  onPageChange,
  onRowsPerPageChange,
  page,
  pageSize,
  pageTokens,
  rowsPerPageOptions,
}) => {
  const { range } = labels;
  const isResettingRowsPerPage = useRef(false);
  const mutableRowsPerPageOptions = useMemo(() => [...rowsPerPageOptions], [rowsPerPageOptions]);
  const rangeLabel = useCallback(
    (start: number, end: number, total: number) =>
      itemCount === 0 ? '' : range(start, end, total, hasNextPage),
    [hasNextPage, itemCount, range],
  );
  const handlePageChange = useCallback(
    (nextPage: number) => {
      if (isResettingRowsPerPage.current && nextPage === 0) {
        isResettingRowsPerPage.current = false;
        return;
      }
      isResettingRowsPerPage.current = false;
      if (nextPage === page) {
        return;
      }
      const token = pageTokens.get(nextPage);
      if (nextPage > 0 && token == null) {
        return;
      }
      onPageChange(nextPage, token);
    },
    [onPageChange, page, pageTokens],
  );
  const handleRowsPerPageChange = useCallback(
    (nextRowsPerPage: number) => {
      // TablePagination immediately calls onPageChange(0) after this callback. The parent already
      // resets the page and cursor atomically, so ignore that second update to avoid losing the size.
      isResettingRowsPerPage.current = true;
      onRowsPerPageChange(nextRowsPerPage);
    },
    [onRowsPerPageChange],
  );

  if (itemCount === 0 && page === 0 && !hasNextPage) {
    return null;
  }

  const totalRows = getEstimatedTotalRows(page, pageSize, itemCount, hasNextPage);

  return (
    <div className='width-full min-width-0 scroll-x padding-top-large'>
      <TablePagination
        paginationAriaLabel='Pagination' // TODO: fix me!
        className='!padding-x-none max-width-full [&_button:last-child]:hidden'
        firstPageLabel={labels.firstPage}
        lastPageLabel={labels.lastPage}
        nextPageLabel={labels.nextPage}
        onPageChange={handlePageChange}
        onRowsPerPageChange={handleRowsPerPageChange}
        page={page}
        previousPageLabel={labels.previousPage}
        rangeLabel={rangeLabel}
        rowsPerPage={pageSize}
        rowsPerPageLabel={labels.rowsPerPage}
        rowsPerPageOptions={mutableRowsPerPageOptions}
        size='Medium'
        totalRows={totalRows}
      />
    </div>
  );
};

export default DevelopmentItemsPagination;
