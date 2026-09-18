import { memo, useCallback, useMemo } from 'react';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { MAX_DISPLAYED_COUNT } from '@modules/monetization-shared/display-count';
import { pluralize } from '@modules/monetization-shared/pluralize';
import { toast } from '@modules/monetization-shared/snackbar/actions';
import {
  TableSelectionProvider,
  useTableSelectionStoreInstance,
} from '@modules/monetization-shared/table-selection/context';
import { useSelectionStats } from '@modules/monetization-shared/table-selection/hooks';
import { useSortItems } from '@modules/monetization-shared/table-sort/useSortItems';
import TableControls, {
  type TTableControlsProps,
} from '@modules/monetization-shared/table-v1/TableControls';
import TableFilterEmptyState from '@modules/monetization-shared/table-v1/TableFilterEmptyState';
import { useCurrentPage } from '@modules/monetization-shared/table-v1/useCurrentPage';
import { useTablePagination } from '@modules/monetization-shared/table-v1/useTablePagination';
import { useTokenizedSearch } from '@modules/monetization-shared/useTokenizedSearch';
import { openPublishErrorDialog } from '../../item-catalog/dialogs/PublishErrorDialog';
import { getPublishErrorMessageKey } from '../../queries/errors';
import { useBatchUpdateShopItems } from '../../queries/useBatchUpdateShopItems';
import { getShopItemKey, type ShopItem } from '../../types';
import { openMarkAsFixedDialog } from '../dialogs/MarkAsFixedDialog';
import { sortExternalEligibilityReportItems } from '../utils/sortExternalEligibilityReportItems';
import ExternalEligibilityReportActionBar from './ExternalEligibilityReportActionBar';
import ExternalEligibilityReportTableBase from './ExternalEligibilityReportTableBase';
import ExternalEligibilityReportTableRow from './ExternalEligibilityReportTableRow';

type Props = {
  shopId: number;
  items: ShopItem[];
  isAllItemsLoaded: boolean;
  selectionLimit?: number;
};

const SEARCH_FIELDS = ['name', 'id'] as const satisfies readonly (keyof ShopItem)[];
const ROWS_PER_PAGE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_SELECTION_LIMIT = 1000;

function ExternalEligibilityReportTableControls(
  props: Omit<TTableControlsProps, 'numSelected' | 'maxSelectable'>,
) {
  const { numSelected } = useSelectionStats<string, ShopItem>();
  return <TableControls numSelected={numSelected} {...props} />;
}

function ExternalEligibilityReportTable({
  shopId,
  items,
  isAllItemsLoaded,
  selectionLimit = DEFAULT_SELECTION_LIMIT,
}: Props) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PersonalizedShop);
  const {
    searchQuery,
    setSearchQuery,
    results: searchedItems,
  } = useTokenizedSearch(items, SEARCH_FIELDS);
  const { sortColumn, sortOrder, onSort, sortedItems } = useSortItems(searchedItems, {
    sort: sortExternalEligibilityReportItems,
  });
  const { page, rowsPerPage, onPageChange, onRowsPerPageChange } = useTablePagination({
    count: sortedItems.length,
    initialRowsPerPage: ROWS_PER_PAGE_OPTIONS[0],
    resetKey: searchQuery,
  });
  const { currentPage: visibleItems } = useCurrentPage(sortedItems, { page, rowsPerPage });
  const { mutate: markAsFixed, isPending: isMarkingAsFixed } = useBatchUpdateShopItems({
    onSuccess: (_data, variables) => {
      const productCount = variables.pendingEdits.size;
      const countArgs = { count: new Intl.NumberFormat().format(productCount) };
      const title = pluralize(
        productCount,
        translate('Message.MarkAsFixedSuccessfulSingle'),
        translate('Message.MarkAsFixedSuccessfulMultiple', countArgs),
      );
      toast({
        title,
        icon: 'icon-regular-circle-check',
      });
    },
    onError: async (error: Error) => {
      const messageKey = await getPublishErrorMessageKey(error);
      openPublishErrorDialog({ message: translate(messageKey) });
    },
  });
  const selectionStore = useTableSelectionStoreInstance(
    { identifier: getShopItemKey },
    {
      currentPage: visibleItems,
      items: searchedItems,
      mode: searchedItems.length <= selectionLimit ? 'all' : 'page',
      limit: selectionLimit,
      disabled: isMarkingAsFixed,
    },
  );
  const showNoMatchingItemsEmptyState =
    items.length > 0 && searchedItems.length === 0 && searchQuery.trim().length > 0;

  const handleMarkAsFixed = useCallback(() => {
    const selectedItems = selectionStore.getSelectedViewableItems();
    if (selectedItems.length === 0) {
      return;
    }
    openMarkAsFixedDialog({
      items: selectedItems,
      onConfirm: () => {
        markAsFixed(
          {
            shopId,
            reason: 'ConfirmFix',
            pendingEdits: new Map(
              selectedItems.map((item) => [getShopItemKey(item), { isVisibleInShop: true }]),
            ),
            pendingCategoryRenames: new Map<string, string>(),
            pendingNewCategories: new Map<string, ShopItem['category']>(),
          },
          { onSuccess: selectionStore.reset },
        );
      },
    });
  }, [markAsFixed, selectionStore, shopId]);

  const rows = useMemo(
    () =>
      visibleItems.map((item) => (
        <ExternalEligibilityReportTableRow key={getShopItemKey(item)} item={item} />
      )),
    [visibleItems],
  );

  return (
    <TableSelectionProvider store={selectionStore}>
      <section className='width-full'>
        <ExternalEligibilityReportActionBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          isSearchDisabled={!isAllItemsLoaded || isMarkingAsFixed}
          onMarkAsFixed={handleMarkAsFixed}
          isMarkAsFixedDisabled={isMarkingAsFixed}
        />
        <ExternalEligibilityReportTableBase
          disableSort={!isAllItemsLoaded || isMarkingAsFixed}
          sortColumn={sortColumn}
          sortOrder={sortOrder}
          onSort={onSort}>
          {showNoMatchingItemsEmptyState ? <TableFilterEmptyState /> : rows}
        </ExternalEligibilityReportTableBase>
        <ExternalEligibilityReportTableControls
          count={searchedItems.length}
          maxDisplayedCount={MAX_DISPLAYED_COUNT}
          page={page}
          rowsPerPage={rowsPerPage}
          rowsPerPageOptions={ROWS_PER_PAGE_OPTIONS}
          onPageChange={onPageChange}
          onRowsPerPageChange={onRowsPerPageChange}
          className='padding-y-small'
        />
      </section>
    </TableSelectionProvider>
  );
}

export default withTranslation(memo(ExternalEligibilityReportTable), [
  TranslationNamespace.PersonalizedShop,
  TranslationNamespace.Table,
  TranslationNamespace.DeveloperProducts,
  TranslationNamespace.Creations,
]);
