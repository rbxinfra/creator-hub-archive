import { useCallback, useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import {
  openRequestErrorDialog,
  openPartialFailuresDialog,
} from '@modules/monetization-shared/error-dialogs';
import { pluralize } from '@modules/monetization-shared/pluralize';
import { toast } from '@modules/monetization-shared/snackbar/actions';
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
import TableFilterEmptyState from '@modules/monetization-shared/table-v1/TableFilterEmptyState';
import { useCurrentPage } from '@modules/monetization-shared/table-v1/useCurrentPage';
import { useTablePagination } from '@modules/monetization-shared/table-v1/useTablePagination';
import { useTokenizedSearch } from '@modules/monetization-shared/useTokenizedSearch';
import { useBatchUpdateGamePasses } from '@modules/passes/queries/useBatchUpdateGamePasses';
import { useShopFreeTrialsNewBadge } from '../../hooks/useShopFreeTrialsNewBadge';
import { withDisableFreeTrialsWarningDialog } from '../dialogs/DisableFreeTrialsWarningDialog';
import type { FreeTrialPass } from '../types';
import { sortFreeTrialPasses } from '../utils/sortFreeTrialPasses';
import FreeTrialsActionBar from './FreeTrialsActionBar';
import FreeTrialsTableBase from './FreeTrialsTableBase';
import FreeTrialsTableRow from './FreeTrialsTableRow';

const ROWS_PER_PAGE_OPTIONS = [10, 20, 50];
const DEFAULT_ROWS_PER_PAGE = ROWS_PER_PAGE_OPTIONS[0]; // 10
const SEARCH_FIELDS = ['name', 'gamePassId'] as const satisfies readonly (keyof FreeTrialPass)[];

const getPassId = (pass: FreeTrialPass) => pass.gamePassId;

type Props = {
  universeId: number;
  passes: FreeTrialPass[];
  title?: string;
  description?: string;
  showTrialsStarted?: boolean;
  showRevenue?: boolean;
  isRevenueLoading?: boolean;
  showTableControls?: boolean;
  className?: string;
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
  title,
  description,
  showTrialsStarted = false,
  showRevenue = false,
  isRevenueLoading,
  showTableControls = false,
  className,
  initialRowsPerPage = DEFAULT_ROWS_PER_PAGE,
  rowsPerPageOptions = ROWS_PER_PAGE_OPTIONS,
}: Props) {
  const { translate } = useTranslation();
  const { dismiss: dismissFreeTrialsNewBadge } = useShopFreeTrialsNewBadge(universeId);

  const {
    searchQuery,
    setSearchQuery,
    results: searchedPasses,
  } = useTokenizedSearch(passes, SEARCH_FIELDS);

  const showNoMatchingItemsEmptyState =
    passes.length > 0 && searchedPasses.length === 0 && searchQuery.trim().length > 0;

  const { page, rowsPerPage, onPageChange, onRowsPerPageChange } = useTablePagination({
    initialRowsPerPage,
    count: searchedPasses.length,
  });

  const { sortedItems, sortColumn, sortOrder, onSort } = useSortItems(searchedPasses, {
    sort: sortFreeTrialPasses,
  });

  const { currentPage } = useCurrentPage(sortedItems, { page, rowsPerPage });

  const { mutate: batchUpdateFreeTrial, isPending: isBatchUpdateFreeTrialPending } =
    useBatchUpdateGamePasses(
      { universeId },
      {
        onPartialFailure: (errors, { passIds }) => {
          if (passIds.length > 1) {
            openPartialFailuresDialog({ count: errors.length });
          } else {
            openRequestErrorDialog();
          }
        },
        onError: () => openRequestErrorDialog(),
      },
    );

  const selectionStore = useTableSelectionStoreInstance(
    { identifier: getPassId },
    {
      currentPage,
      items: searchedPasses,
      mode: 'all',
      disabled: isBatchUpdateFreeTrialPending,
    },
  );

  const handleBulkToggleFreeTrial: BulkActionHandler = useCallback(
    (action) => {
      dismissFreeTrialsNewBadge();
      const passIds = selectionStore.getSelectedViewableItems().map(getPassId);
      const updateFreeTrials = () =>
        batchUpdateFreeTrial(
          { passIds, enabled: action === 'enabling', property: 'isTrialEnabled' },
          {
            onSuccess: ({ errors }) => {
              selectionStore.reset();

              const successCount = passIds.length - (errors?.length ?? 0);
              if (successCount > 0) {
                const message = pluralize(
                  successCount,
                  translate('Message.SuccessfullyUpdatedSingleGamePass'),
                  translate('Message.SuccessfullyUpdatedMultipleGamePasses', {
                    count: successCount.toString(),
                  }),
                );
                toast({ title: message });
              }
            },
          },
        );

      if (action === 'disabling') {
        void withDisableFreeTrialsWarningDialog({
          universeId,
          count: passIds.length,
          onConfirm: updateFreeTrials,
        });
        return;
      }

      updateFreeTrials();
    },
    [batchUpdateFreeTrial, selectionStore, translate, dismissFreeTrialsNewBadge, universeId],
  );

  const rows = useMemo(
    () =>
      currentPage.map((pass) => (
        <FreeTrialsTableRow
          key={pass.gamePassId}
          universeId={universeId}
          pass={pass}
          showTrialsStarted={showTrialsStarted}
          showRevenue={showRevenue}
          isRevenueLoading={isRevenueLoading}
        />
      )),
    [currentPage, universeId, showTrialsStarted, showRevenue, isRevenueLoading],
  );

  const hasTitle = !!title;
  const hasDescription = !!description;

  return (
    <TableSelectionProvider store={selectionStore}>
      <section className={className}>
        {(hasTitle || hasDescription) && (
          <div className='flex flex-col gap-small margin-bottom-medium'>
            {hasTitle && <h2 className='text-heading-small margin-none'>{title}</h2>}
            {hasDescription && <span className='text-body-small'>{description}</span>}
          </div>
        )}

        <FreeTrialsActionBar
          className='margin-bottom-medium'
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onBulkAction={handleBulkToggleFreeTrial}
          isBulkActionPending={isBatchUpdateFreeTrialPending}
        />

        <FreeTrialsTableBase
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSort={onSort}
          showTrialsStarted={showTrialsStarted}
          showRevenue={showRevenue}>
          {showNoMatchingItemsEmptyState ? <TableFilterEmptyState /> : rows}
        </FreeTrialsTableBase>

        {showTableControls && (
          <FreeTrialsTableControls
            rowsPerPageOptions={rowsPerPageOptions}
            count={searchedPasses.length}
            page={page}
            rowsPerPage={rowsPerPage}
            onPageChange={onPageChange}
            onRowsPerPageChange={onRowsPerPageChange}
            className='padding-y-small'
          />
        )}
      </section>
    </TableSelectionProvider>
  );
}

export default FreeTrialsTable;
