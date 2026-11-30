import { useCallback, useMemo } from 'react';
import {
  TableSelectionProvider,
  useTableSelectionStoreInstance,
} from '@modules/monetization-shared/table-selection/context';
import {
  useSelectionStats,
  type BulkActionHandler,
} from '@modules/monetization-shared/table-selection/hooks';
import type { SortOrder } from '@modules/monetization-shared/table-sort/types';
import { useSortItems } from '@modules/monetization-shared/table-sort/useSortItems';
import TableControls from '@modules/monetization-shared/table-v1/TableControls';
import type { TTableControlsProps } from '@modules/monetization-shared/table-v1/TableControls';
import TableFilterEmptyState from '@modules/monetization-shared/table-v1/TableFilterEmptyState';
import { useCurrentPage } from '@modules/monetization-shared/table-v1/useCurrentPage';
import { useTablePagination } from '@modules/monetization-shared/table-v1/useTablePagination';
import { useTokenizedSearch } from '@modules/monetization-shared/useTokenizedSearch';
import { useFreeTrialsPassMetrics } from '../hooks/useFreeTrialsPassMetrics';
import { useToggleFreeTrials } from '../hooks/useToggleFreeTrials';
import type { FreeTrialPass, FreeTrialPassMetricState, SortableFreeTrialColumn } from '../types';
import { sortFreeTrialPasses } from '../utils/sortFreeTrialPasses';
import FreeTrialsActionBar from './FreeTrialsActionBar';
import FreeTrialsTableBase from './FreeTrialsTableBase';
import FreeTrialsTableRow from './FreeTrialsTableRow';

const ROWS_PER_PAGE_OPTIONS = [10, 20, 50];
const DEFAULT_ROWS_PER_PAGE = ROWS_PER_PAGE_OPTIONS[0]; // 10
const SEARCH_FIELDS = ['name', 'gamePassId'] as const satisfies readonly (keyof FreeTrialPass)[];

const getPassId = (pass: FreeTrialPass) => pass.gamePassId;

// A failed or in-flight metric shows a placeholder, so it must not order the rows.
const sortableMetricValues = (metric: FreeTrialPassMetricState) =>
  metric.isLoading || metric.isError ? undefined : metric.data;

type Props = {
  universeId: number;
  passes: FreeTrialPass[];
  title?: string;
  className?: string;
  /**
   * Shows per-pass analytics columns in place of the trials started placeholder. Needs the
   * free trials analytics providers.
   */
  showMetrics?: boolean;
};

function FreeTrialsTableControls(
  props: Omit<TTableControlsProps, 'numSelected' | 'maxSelectable'>,
) {
  const { numSelected } = useSelectionStats();
  return <TableControls numSelected={numSelected} {...props} />;
}

function FreeTrialsTable({ universeId, passes, title, className, showMetrics = false }: Props) {
  // Skips its requests when metrics are hidden
  const metrics = useFreeTrialsPassMetrics({ universeId, enabled: showMetrics });

  const {
    searchQuery,
    setSearchQuery,
    results: searchedPasses,
  } = useTokenizedSearch(passes, SEARCH_FIELDS);

  const showNoMatchingItemsEmptyState =
    passes.length > 0 && searchedPasses.length === 0 && searchQuery.trim().length > 0;

  const { page, rowsPerPage, onPageChange, onRowsPerPageChange } = useTablePagination({
    initialRowsPerPage: DEFAULT_ROWS_PER_PAGE,
    count: searchedPasses.length,
  });

  const sortPasses = useCallback(
    (items: FreeTrialPass[], column: SortableFreeTrialColumn | undefined, order: SortOrder) =>
      sortFreeTrialPasses(items, column, order, {
        creatorRevenue: sortableMetricValues(metrics.creatorRevenue),
        redemptions: sortableMetricValues(metrics.redemptions),
        conversionRate: sortableMetricValues(metrics.conversionRate),
        purchaseRate: sortableMetricValues(metrics.purchaseRate),
      }),
    [metrics],
  );

  const { sortedItems, sortColumn, sortOrder, onSort } = useSortItems(searchedPasses, {
    sort: sortPasses,
  });

  const { currentPage } = useCurrentPage(sortedItems, { page, rowsPerPage });

  const { toggleFreeTrials, isPending: isToggleFreeTrialsPending } = useToggleFreeTrials({
    universeId,
  });

  const selectionStore = useTableSelectionStoreInstance(
    { identifier: getPassId },
    {
      currentPage,
      items: searchedPasses,
      mode: 'all',
      disabled: isToggleFreeTrialsPending,
    },
  );

  const handleBulkToggleFreeTrial: BulkActionHandler = useCallback(
    (action) =>
      toggleFreeTrials(
        action,
        selectionStore.getSelectedViewableItems().map(getPassId),
        selectionStore.reset,
      ),
    [selectionStore, toggleFreeTrials],
  );

  const rows = useMemo(
    () =>
      currentPage.map((pass) => (
        <FreeTrialsTableRow
          key={pass.gamePassId}
          universeId={universeId}
          pass={pass}
          showTrialsStarted={!showMetrics}
          metrics={showMetrics ? metrics : undefined}
        />
      )),
    [currentPage, universeId, showMetrics, metrics],
  );

  return (
    <TableSelectionProvider store={selectionStore}>
      <section className={className}>
        {!!title && (
          <div className='margin-bottom-medium'>
            <h2 className='text-heading-small margin-none'>{title}</h2>
          </div>
        )}

        <FreeTrialsActionBar
          className='margin-bottom-medium'
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onBulkAction={handleBulkToggleFreeTrial}
          isBulkActionPending={isToggleFreeTrialsPending}
        />

        <FreeTrialsTableBase
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSort={onSort}
          showTrialsStarted={!showMetrics}
          showMetrics={showMetrics}>
          {showNoMatchingItemsEmptyState ? <TableFilterEmptyState /> : rows}
        </FreeTrialsTableBase>

        <FreeTrialsTableControls
          rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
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
