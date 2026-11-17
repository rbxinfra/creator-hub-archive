import { useCallback, useMemo } from 'react';
import { Button, clsx } from '@rbx/foundation-ui';
import { useTranslationWithNamespace } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  TableSelectionProvider,
  useTableSelectionStoreInstance,
} from '@modules/monetization-shared/table-selection/context';
import {
  useHasViewableSelection,
  useSelectionStats,
} from '@modules/monetization-shared/table-selection/hooks';
import { useSortItems } from '@modules/monetization-shared/table-sort/useSortItems';
import TableControls from '@modules/monetization-shared/table-v1/TableControls';
import type { TTableControlsProps } from '@modules/monetization-shared/table-v1/TableControls';
import { useCurrentPage } from '@modules/monetization-shared/table-v1/useCurrentPage';
import { useTablePagination } from '@modules/monetization-shared/table-v1/useTablePagination';
import { useGamePassRevenue } from '../hooks/useGamePassRevenue';
import { useToggleFreeTrials } from '../hooks/useToggleFreeTrials';
import type { FreeTrialPass } from '../types';
import { sortFreeTrialPasses } from '../utils/sortFreeTrialPasses';
import FreeTrialsTableBase from './FreeTrialsTableBase';
import FreeTrialsTableRow from './FreeTrialsTableRow';

const ROWS_PER_PAGE = 5;
// No options hides the rows per page selector
const ROWS_PER_PAGE_OPTIONS: number[] = [];

const getPassId = (pass: FreeTrialPass) => pass.gamePassId;

function EnableFreeTrialButton({
  onClick,
  isPending,
}: {
  onClick: () => void;
  isPending: boolean;
}) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);
  const hasSelection = useHasViewableSelection();

  return (
    <Button
      className='min-width-full medium:min-width-fit'
      variant='Emphasis'
      size='Medium'
      isDisabled={isPending || !hasSelection}
      isLoading={isPending}
      onClick={onClick}>
      {translate('Action.EnableFreeTrial')}
    </Button>
  );
}

function RecommendedFreeTrialsTableControls(
  props: Omit<TTableControlsProps, 'numSelected' | 'maxSelectable'>,
) {
  const { numSelected } = useSelectionStats();
  return <TableControls numSelected={numSelected} {...props} />;
}

type Props = {
  universeId: number;
  /** Passes recommended for a free trial, all with free trials disabled */
  passes: FreeTrialPass[];
  className?: string;
};

function RecommendedFreeTrialsTable({ universeId, passes, className }: Props) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.ProductTrials);

  const {
    data: revenueByGamePassId,
    isLoading: isRevenueLoading,
    isError: isRevenueError,
  } = useGamePassRevenue({ universeId });

  const hasRevenue = !isRevenueLoading && !isRevenueError;

  const passesWithRevenue: FreeTrialPass[] = useMemo(() => {
    if (!hasRevenue) {
      return passes;
    }

    return passes
      .map((pass) => ({
        ...pass,
        // Passes missing from the response had no revenue in the window
        revenueLast30Days: revenueByGamePassId.get(pass.gamePassId) ?? 0,
      }))
      .sort((a, b) => b.revenueLast30Days - a.revenueLast30Days);
  }, [passes, revenueByGamePassId, hasRevenue]);

  const { page, rowsPerPage, onPageChange, onRowsPerPageChange } = useTablePagination({
    initialRowsPerPage: ROWS_PER_PAGE,
    count: passesWithRevenue.length,
  });

  const { sortedItems, sortColumn, sortOrder, onSort } = useSortItems(passesWithRevenue, {
    sort: sortFreeTrialPasses,
  });

  const { currentPage } = useCurrentPage(sortedItems, { page, rowsPerPage });

  const { toggleFreeTrials, isPending: isToggleFreeTrialsPending } = useToggleFreeTrials({
    universeId,
  });

  const selectionStore = useTableSelectionStoreInstance(
    { identifier: getPassId },
    {
      currentPage,
      items: passesWithRevenue,
      mode: 'all',
      disabled: isToggleFreeTrialsPending,
    },
  );

  const handleEnableFreeTrials = useCallback(
    () =>
      toggleFreeTrials(
        'enabling',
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
          showRevenue
          isRevenueLoading={isRevenueLoading}
        />
      )),
    [currentPage, universeId, isRevenueLoading],
  );

  return (
    <TableSelectionProvider store={selectionStore}>
      <section className={className}>
        <div
          className={clsx(
            'flex flex-col gap-medium margin-bottom-medium',
            'medium:flex-row medium:justify-between medium:items-center',
          )}>
          <div className='flex flex-col gap-small'>
            <h2 className='text-heading-small margin-none'>
              {translate('Heading.RecommendedFreeTrials')}
            </h2>
            <span className='text-body-small'>
              {translate('Description.RecommendedFreeTrialsEarlyTestResults')}
            </span>
          </div>
          <EnableFreeTrialButton
            onClick={handleEnableFreeTrials}
            isPending={isToggleFreeTrialsPending}
          />
        </div>

        <FreeTrialsTableBase
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSort={onSort}
          showRevenue>
          {rows}
        </FreeTrialsTableBase>

        {passesWithRevenue.length > ROWS_PER_PAGE && (
          <RecommendedFreeTrialsTableControls
            rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
            count={passesWithRevenue.length}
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

export default RecommendedFreeTrialsTable;
