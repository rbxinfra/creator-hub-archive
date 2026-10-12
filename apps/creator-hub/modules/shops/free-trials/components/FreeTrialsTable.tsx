import { useCallback, useMemo } from 'react';
import {
  TableSelectionProvider,
  useTableSelectionStoreInstance,
} from '@modules/monetization-shared/table-selection/context';
import {
  useSelectionStats,
  type BulkActionHandler,
} from '@modules/monetization-shared/table-selection/hooks';
import { useSortItems } from '@modules/monetization-shared/table-sort/useSortItems';
import TableControls from '@modules/monetization-shared/table-v1/TableControls';
import type { TTableControlsProps } from '@modules/monetization-shared/table-v1/TableControls';
import { useCurrentPage } from '@modules/monetization-shared/table-v1/useCurrentPage';
import { useTablePagination } from '@modules/monetization-shared/table-v1/useTablePagination';
import { useTokenizedSearch } from '@modules/monetization-shared/useTokenizedSearch';
import type { FreeTrialPass } from '../types';
import { sortFreeTrialPasses } from '../utils/sortFreeTrialPasses';
import FreeTrialsActionBar from './FreeTrialsActionBar';
import FreeTrialsTableBase from './FreeTrialsTableBase';
import FreeTrialsTableRow from './FreeTrialsTableRow';

const ROWS_PER_PAGE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_ROWS_PER_PAGE = ROWS_PER_PAGE_OPTIONS[0]; // 10
const SEARCH_FIELDS = ['name', 'gamePassId'] as const satisfies readonly (keyof FreeTrialPass)[];

const getPassId = (pass: FreeTrialPass) => pass.gamePassId;

type Props = {
  universeId: number;
  passes: FreeTrialPass[];
  initialRowsPerPage?: number;
  rowsPerPageOptions?: number[];
};

function FreeTrialsTableControls(
  props: Omit<TTableControlsProps, 'numSelected' | 'maxSelectable'>,
) {
  const { numSelected } = useSelectionStats();
  return <TableControls numSelected={numSelected} {...props} />;
}

function FreeTrialsTable({
  universeId,
  passes,
  initialRowsPerPage = DEFAULT_ROWS_PER_PAGE,
  rowsPerPageOptions = ROWS_PER_PAGE_OPTIONS,
}: Props) {
  const {
    searchQuery,
    setSearchQuery,
    results: searchedPasses,
  } = useTokenizedSearch(passes, SEARCH_FIELDS);

  const { page, rowsPerPage, onPageChange, onRowsPerPageChange } = useTablePagination({
    initialRowsPerPage,
    count: searchedPasses.length,
  });

  const { sortedItems, sortColumn, sortOrder, onSort } = useSortItems(searchedPasses, {
    sort: sortFreeTrialPasses,
  });

  const { currentPage } = useCurrentPage(sortedItems, { page, rowsPerPage });

  const selectionStore = useTableSelectionStoreInstance(
    { identifier: getPassId },
    { currentPage, items: searchedPasses, mode: 'all' },
  );

  const handleBulkToggleFreeTrial: BulkActionHandler = useCallback(() => {
    // TODO: bulk update free trial status for the selected passes.
  }, []);

  const rows = useMemo(
    () =>
      currentPage.map((pass) => (
        <FreeTrialsTableRow key={pass.gamePassId} universeId={universeId} pass={pass} />
      )),
    [currentPage, universeId],
  );

  return (
    <TableSelectionProvider store={selectionStore}>
      <section>
        <FreeTrialsActionBar
          className='margin-bottom-medium'
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onBulkAction={handleBulkToggleFreeTrial}
        />

        <FreeTrialsTableBase sortColumn={sortColumn} sortOrder={sortOrder} onSort={onSort}>
          {rows}
        </FreeTrialsTableBase>

        <FreeTrialsTableControls
          rowsPerPageOptions={rowsPerPageOptions}
          count={searchedPasses.length}
          page={page}
          rowsPerPage={rowsPerPage}
          onPageChange={onPageChange}
          onRowsPerPageChange={onRowsPerPageChange}
          className='padding-y-small'
        />
      </section>
    </TableSelectionProvider>
  );
}

export default FreeTrialsTable;
