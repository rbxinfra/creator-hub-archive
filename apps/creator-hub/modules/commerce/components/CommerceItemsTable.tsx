import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation, withTranslation } from '@rbx/intl';
import {
  Checkbox,
  makeStyles,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
} from '@rbx/ui';
import type { CommerceItemModel } from '@modules/clients/commerce';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import useFormatters from '../hooks/useFormatters';
import CommerceItemRow from './CommerceItemRow';

interface CommerceItemsTableProps {
  commerceItems: CommerceItemModel[];
  showCheckboxes?: boolean;
  handleSelectedChange?: (commerceItemIds: string[]) => void;
  deselectedCommerceItemIds?: string[];
  setDeselectedCommerceItemIds?: React.Dispatch<React.SetStateAction<string[]>>;
  catalogSelectedCommerceItemIds?: string[];
  setCatalogSelectedCommerceItemIds?: React.Dispatch<React.SetStateAction<string[]>>;
  updateCatalogSelectedCommerceItemIds?: boolean;
  useCatalogSelectedCommerceItemIds?: boolean;
}

const useStyles = makeStyles()((theme) => ({
  pagination: {
    whiteSpace: 'nowrap',
    borderBottom: 'none',
    display: 'flex',
    justifyContent: 'flex-end',
  },
  paginationToolbar: {
    padding: 0,
    minHeight: 60,
  },
  thumbnailContainer: {
    height: 48,
    width: 48,
    borderRadius: theme.border.radius.xsmall.borderRadius,
    overflow: 'hidden',
  },
  columnCollapsed: {
    width: 0,
  },
  cellCompact: {
    paddingTop: theme.spacing(1),
    paddingBottom: theme.spacing(1),
    maxWidth: 0,
  },
  mutedContent: {
    color: theme.palette.content.muted,
  },
  standardContent: {
    color: theme.palette.content.standard,
  },
  checkBox: {
    padding: 8,
  },
}));

/**
 * Selectable table of commerce items.
 */
const CommerceItemsTable = ({
  commerceItems,
  showCheckboxes,
  handleSelectedChange,
  deselectedCommerceItemIds,
  setDeselectedCommerceItemIds,
  catalogSelectedCommerceItemIds,
  setCatalogSelectedCommerceItemIds,
  updateCatalogSelectedCommerceItemIds,
  useCatalogSelectedCommerceItemIds,
}: CommerceItemsTableProps) => {
  const { translate } = useTranslation();
  const { classes, cx } = useStyles();
  const { formatPrice } = useFormatters();
  // TODO(SUBS-3216): share / persist user-selected pagination row counts across commerce table UIs
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(0);

  const [selectedIds, setSelectedIds] = useState(() => new Set<string>());
  const commerceItemIds = useMemo(
    () => new Set(commerceItems.map((item) => item.id)),
    [commerceItems],
  );

  const catalogSelection = useCatalogSelectedCommerceItemIds
    ? catalogSelectedCommerceItemIds
    : undefined;
  const [previousInputs, setPreviousInputs] = useState<{
    commerceItemIds: Set<string>;
    catalogSelection?: string[];
    deselectedCommerceItemIds?: string[];
  }>({ commerceItemIds });
  const catalogChanged = commerceItemIds !== previousInputs.commerceItemIds;
  const preselectionChanged = catalogSelection !== previousInputs.catalogSelection;
  const deselectionChanged = deselectedCommerceItemIds !== previousInputs.deselectedCommerceItemIds;

  const lastPage = Math.max(0, Math.ceil(commerceItems.length / rowsPerPage) - 1);
  const activePage = Math.min(page, lastPage);

  // Apply new selection requests and catalog changes before rendering the rows.
  if (catalogChanged || preselectionChanged || deselectionChanged) {
    setPreviousInputs({ commerceItemIds, catalogSelection, deselectedCommerceItemIds });
    const nextSelectedIds = new Set(
      catalogChanged
        ? Array.from(selectedIds).filter((itemId) => commerceItemIds.has(itemId))
        : selectedIds,
    );
    if (deselectionChanged) {
      deselectedCommerceItemIds?.forEach((itemId) => nextSelectedIds.delete(itemId));
    }
    if (preselectionChanged) {
      catalogSelection?.forEach((itemId) => {
        if (commerceItemIds.has(itemId)) {
          nextSelectedIds.add(itemId);
        }
      });
    }
    if (
      nextSelectedIds.size !== selectedIds.size ||
      Array.from(nextSelectedIds).some((itemId) => !selectedIds.has(itemId))
    ) {
      setSelectedIds(nextSelectedIds);
    }
    setPage(activePage);
  }

  const selectedItemIds = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const selectedCount = selectedItemIds.length;

  const toggleSelected = useCallback((commerceItemId: string) => {
    setSelectedIds((prevSelectedIds) => {
      const nextSelectedIds = new Set(prevSelectedIds);
      if (!nextSelectedIds.delete(commerceItemId)) {
        nextSelectedIds.add(commerceItemId);
      }
      return nextSelectedIds;
    });
  }, []);

  // TODO(SUBS-3217): lazy load pages
  const visibleRows = useMemo(
    () =>
      commerceItems
        .slice(activePage * rowsPerPage, (activePage + 1) * rowsPerPage)
        .map((item) => ({ item, price: formatPrice(item.lastSyncedPrice) })),
    [commerceItems, activePage, rowsPerPage, formatPrice],
  );

  useEffect(() => {
    if (deselectedCommerceItemIds?.length) {
      setDeselectedCommerceItemIds?.([]);
    }
  }, [deselectedCommerceItemIds, setDeselectedCommerceItemIds]);

  useEffect(() => {
    handleSelectedChange?.(selectedItemIds);
  }, [selectedItemIds, handleSelectedChange]);

  useEffect(() => {
    if (catalogSelection?.length) {
      setCatalogSelectedCommerceItemIds?.([]);
    }
  }, [catalogSelection, setCatalogSelectedCommerceItemIds]);

  // Keep track of selected catalog items for create flow
  useEffect(() => {
    if (
      updateCatalogSelectedCommerceItemIds &&
      (catalogSelectedCommerceItemIds?.length !== selectedItemIds.length ||
        catalogSelectedCommerceItemIds.some((itemId, index) => itemId !== selectedItemIds[index]))
    ) {
      setCatalogSelectedCommerceItemIds?.(selectedItemIds);
    }
  }, [
    selectedItemIds,
    catalogSelectedCommerceItemIds,
    setCatalogSelectedCommerceItemIds,
    updateCatalogSelectedCommerceItemIds,
  ]);

  return (
    <TableContainer>
      <Table padding='normal' size='medium'>
        <TableHead>
          <TableRow>
            {showCheckboxes && (
              <TableCell className={cx(classes.columnCollapsed, classes.checkBox)}>
                <Checkbox
                  color='secondary'
                  indeterminate={selectedCount > 0 && selectedCount < commerceItems.length}
                  checked={selectedCount > 0 && selectedCount === commerceItems.length}
                  onClick={() => {
                    setSelectedIds(selectedCount === 0 ? new Set(commerceItemIds) : new Set());
                  }}
                />
              </TableCell>
            )}
            <TableCell
              className={cx(selectedCount > 0 ? classes.standardContent : classes.mutedContent)}>
              {selectedCount > 0
                ? translate('Label.NSelected', { n: selectedCount.toString() })
                : translate('Label.CatalogItem')}
            </TableCell>
            <TableCell className={cx(classes.mutedContent, classes.columnCollapsed)} align='right'>
              {translate('Label.Price')}
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {visibleRows.map(({ item, price }) => (
            <CommerceItemRow
              key={item.id}
              commerceItem={item}
              price={price}
              isSelected={selectedIds.has(item.id)}
              showCheckbox={!!showCheckboxes}
              onToggle={showCheckboxes ? toggleSelected : undefined}
              checkBoxClassName={classes.checkBox}
              cellClassName={classes.cellCompact}
              thumbnailClassName={classes.thumbnailContainer}
            />
          ))}
        </TableBody>
      </Table>
      <TablePagination
        component='div'
        className={classes.pagination}
        classes={{ toolbar: classes.paginationToolbar }}
        rowsPerPageOptions={[10, 20, 50]}
        count={commerceItems.length}
        rowsPerPage={rowsPerPage}
        page={activePage}
        onPageChange={(_event: unknown, newPage: number) => {
          setPage(newPage);
        }}
        onRowsPerPageChange={(event: React.ChangeEvent<HTMLInputElement>) => {
          setRowsPerPage(parseInt(event.target.value, 10));
          setPage(0);
        }}
      />
    </TableContainer>
  );
};

export default withTranslation(memo(CommerceItemsTable), [TranslationNamespace.Commerce]);
