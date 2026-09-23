import { useMemo, useCallback, useState } from 'react';
import { closestCenter } from '@dnd-kit/collision';
import { useDragOperation } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { useTranslation } from '@rbx/intl';
import {
  Checkbox,
  DragHandleIcon,
  IconButton,
  TableSortLabel,
  useMediaQuery,
  useTheme,
} from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import formatHeaderBackgroundStyle from './formatHeaderBackgroundStyle';
import GenericCellContentWithTooltip from './GenericCellContentWithTooltip';
import GenericTableCell from './GenericTableCell';
import useGenericTableHeaderCellStyles from './GenericTableHeaderCell.styles';
import { TABLE_COLUMN_SORTABLE_MODIFIERS } from './tableColumnDragModifiers';
import { SORTABLE_TRANSITION_DISABLED } from './tableColumnReorderAnimation';
import type { TableColumnConfig } from './types/GenericColumnType';
import { ColumnType, ColumnTypeToAlign, resolveTableColumnTitle } from './types/GenericColumnType';
import { TableSortOrder } from './types/TableSort';

const TableSortOrderToSortLabel: Record<TableSortOrder, 'asc' | 'desc'> = {
  [TableSortOrder.asc]: 'asc',
  [TableSortOrder.desc]: 'desc',
};

const defaultTabletColumnWidth = 200;

type TGenericTableHeaderCellProps<TColumnKey extends string | number> = {
  config: TableColumnConfig<TColumnKey>;
  order: TableSortOrder | undefined;
  orderBy: TColumnKey | undefined;
  onSort: (key: TColumnKey, sortOrder?: TableSortOrder) => void;
  isDataLoading?: boolean;
  isReorderable?: boolean;
  reorderIndex: number;
};
const GenericTableHeaderCell = <TColumnKey extends string | number>({
  config,
  order,
  orderBy,
  onSort,
  isDataLoading,
  isReorderable = false,
  reorderIndex,
}: TGenericTableHeaderCellProps<TColumnKey>) => {
  const theme = useTheme();
  const isScrollableView = useMediaQuery((t) => t.breakpoints.between('Medium', 'XLarge'));
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const reorderColumnLabel = tPendingTranslation(
    'Reorder metric column',
    'Accessible label for a table metric column drag handle.',
    translationKey('Action.ExploreMode.ReorderTableColumn', TranslationNamespace.Analytics),
  );
  const {
    classes: { headerCell, hiddenSortIcon, label, labelIcon, dragHandle, dragHandleVisible },
    cx,
  } = useGenericTableHeaderCellStyles();
  const { handleRef, ref } = useSortable({
    id: String(config.columnKey),
    index: reorderIndex,
    disabled: !isReorderable,
    collisionDetector: closestCenter,
    modifiers: TABLE_COLUMN_SORTABLE_MODIFIERS,
    // The table animates whole columns on reorder; dnd-kit would only move the header.
    transition: SORTABLE_TRANSITION_DISABLED,
  });
  const { source: dragSource } = useDragOperation();
  const [isDragHandleVisible, setIsDragHandleVisible] = useState(false);

  const columnWidth = useMemo(() => {
    if (!isScrollableView) {
      return config.widthWeight ? `${config.widthWeight}%` : undefined;
    }
    return defaultTabletColumnWidth;
  }, [isScrollableView, config]);

  const sortOnClick = useCallback(() => {
    if (!config.sort || isDataLoading) {
      return;
    }
    let newOrder: TableSortOrder;
    if (config.sort.isFixedOrder) {
      newOrder = config.sort.direction;
    } else if (orderBy === config.columnKey) {
      newOrder = order === TableSortOrder.desc ? TableSortOrder.asc : TableSortOrder.desc;
    } else {
      newOrder = config.sort.direction || TableSortOrder.desc;
    }
    onSort(config.columnKey, newOrder);
  }, [config, onSort, order, orderBy, isDataLoading]);

  const direction = useMemo(() => {
    if (config.sort?.isFixedOrder) {
      return TableSortOrderToSortLabel[config.sort.direction];
    }
    return orderBy === config.columnKey && order
      ? TableSortOrderToSortLabel[order]
      : TableSortOrderToSortLabel[config.sort?.direction ?? TableSortOrder.desc];
  }, [config, order, orderBy]);

  const cellContent = useMemo(() => {
    const { columnType, selection, titleOverride, titleKey } = config;

    if (columnType === ColumnType.Selection && selection?.headerCellSelectionData) {
      const { rowKey, checked, indeterminate, disabled, onChange } =
        selection.headerCellSelectionData;
      return (
        <Checkbox
          size='medium'
          disableRipple
          value={rowKey}
          checked={checked}
          indeterminate={indeterminate}
          disabled={disabled}
          color='secondary'
          onChange={(e, givenChecked) => {
            onChange?.(e.target.value, givenChecked);
          }}
        />
      );
    }

    return (
      <GenericCellContentWithTooltip
        content={resolveTableColumnTitle(translate, titleKey, titleOverride)}
        tooltip={config.tooltipKey ? translate(config.tooltipKey) : undefined}
        align={config.columnAlignment ?? ColumnTypeToAlign[config.columnType]}
      />
    );
  }, [config, translate]);

  return (
    <GenericTableCell
      className={headerCell}
      align={config.columnAlignment ?? ColumnTypeToAlign[config.columnType]}
      key={config.columnKey}
      width={columnWidth}
      ref={ref}
      data-table-column-key={String(config.columnKey)}
      data-table-reorder-header
      onMouseEnter={() => setIsDragHandleVisible(true)}
      onMouseLeave={() => setIsDragHandleVisible(false)}
      onFocusCapture={() => setIsDragHandleVisible(true)}
      onBlurCapture={() => setIsDragHandleVisible(false)}
      style={formatHeaderBackgroundStyle(config, theme)}>
      {isReorderable ? (
        <IconButton
          ref={handleRef}
          aria-label={reorderColumnLabel}
          data-table-column-drag-handle
          size='small'
          color='onMediaLight'
          variant='contained'
          className={cx(dragHandle, isDragHandleVisible && !dragSource && dragHandleVisible)}
          onClick={(event) => event.stopPropagation()}>
          <DragHandleIcon fontSize='small' />
        </IconButton>
      ) : null}
      {!config.sort ? (
        cellContent
      ) : (
        <TableSortLabel
          component='div'
          classes={{ root: label, icon: config.sort.hideSortIcon ? hiddenSortIcon : labelIcon }}
          active={orderBy === config.columnKey}
          disabled={isDataLoading}
          direction={direction}
          hideSortIcon={config.sort.hideSortIcon}
          onClick={sortOnClick}>
          {cellContent}
        </TableSortLabel>
      )}
    </GenericTableCell>
  );
};
export default GenericTableHeaderCell;
