import { useMemo, useCallback, useState } from 'react';
import { closestCenter } from '@dnd-kit/collision';
import { useDragOperation } from '@dnd-kit/react';
import { useSortable } from '@dnd-kit/react/sortable';
import { Checkbox, clsx, IconButton, TableHeaderCell } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { DragHandleIcon, TableSortLabel } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import GenericCellContentWithTooltip from './GenericCellContentWithTooltip';
import {
  foundationCellAlignment,
  ScrollableTableQuery,
  useTableMediaQuery,
} from './GenericTableCell.styles';
import { formatFoundationHeaderBackgroundStyle } from './GenericTableV2.styles';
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
  const isScrollableView = useTableMediaQuery(ScrollableTableQuery);
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());
  const reorderColumnLabel = tPendingTranslation(
    'Reorder metric column',
    'Accessible label for a table metric column drag handle.',
    translationKey('Action.ExploreMode.ReorderTableColumn', TranslationNamespace.Analytics),
  );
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

  const alignment = foundationCellAlignment(
    config.columnAlignment ?? ColumnTypeToAlign[config.columnType],
  );

  const cellContent = useMemo(() => {
    const { columnType, selection, titleOverride, titleKey } = config;

    if (columnType === ColumnType.Selection && selection?.headerCellSelectionData) {
      const { rowKey, checked, indeterminate, disabled, onChange } =
        selection.headerCellSelectionData;
      return (
        <Checkbox
          size='Medium'
          placement='Start'
          className='!inline-flex size-[42px] items-center justify-center'
          aria-label={resolveTableColumnTitle(translate, titleKey, titleOverride)}
          value={rowKey}
          isChecked={indeterminate ? 'indeterminate' : checked}
          isDisabled={disabled}
          onCheckedChange={(givenChecked) => onChange?.(rowKey, givenChecked === true)}
        />
      );
    }

    const align = config.columnAlignment ?? ColumnTypeToAlign[config.columnType];
    const titleContent = (
      <GenericCellContentWithTooltip
        content={resolveTableColumnTitle(translate, titleKey, titleOverride)}
        tooltip={config.tooltipKey ? translate(config.tooltipKey) : undefined}
        align={align}
      />
    );
    if (!config.subtitle) {
      return titleContent;
    }
    return (
      <div>
        {titleContent}
        <div
          className='text-body-small content-muted'
          style={{ textAlign: align === 'inherit' ? undefined : align }}
          data-testid={`${config.columnKey}-header-subtitle`}>
          {config.subtitle}
        </div>
      </div>
    );
  }, [config, translate]);

  return (
    <TableHeaderCell
      className='bg-none relative !text-align-y-center !padding-y-large [&>div]:text-label-medium [&>div]:![font-weight:var(--font-weight-700)] [&>div]:content-default [&>div]:items-start [&>div>span]:no-clip [&>div>span]:width-full'
      align={alignment}
      key={config.columnKey}
      ref={isReorderable ? ref : undefined}
      data-table-column-key={String(config.columnKey)}
      data-table-reorder-header
      onMouseEnter={() => setIsDragHandleVisible(true)}
      onMouseLeave={() => setIsDragHandleVisible(false)}
      onFocusCapture={() => setIsDragHandleVisible(true)}
      onBlurCapture={() => setIsDragHandleVisible(false)}
      style={{ ...formatFoundationHeaderBackgroundStyle(config), width: columnWidth }}>
      {/* Keep the held drag glyph over the Foundation button until its migration. */}
      {isReorderable ? (
        <span
          data-table-column-drag-handle
          className={clsx(
            'absolute top-[0px] left-[50%] [transform:translate(-50%,-50%)] [z-index:1050] transition-opacity duration-[120ms] ease-[ease]',
            isDragHandleVisible && !dragSource
              ? 'opacity-[1] pointer-events-auto'
              : 'opacity-[0] pointer-events-none',
          )}>
          <IconButton
            ref={handleRef}
            ariaLabel={reorderColumnLabel}
            size='XSmall'
            variant='OverMedia'
            icon='icon-filled-minus'
            className='[&>span.icon]:invisible'
            onClick={(event) => event.stopPropagation()}
          />
          <DragHandleIcon
            fontSize='small'
            className='absolute top-[50%] left-[50%] [transform:translate(-50%,-50%)] pointer-events-none content-[var(--color-extended-white-100)]'
          />
        </span>
      ) : null}
      <span className='[display:contents]'>
        {!config.sort ? (
          cellContent
        ) : (
          <TableSortLabel
            component='div'
            classes={{
              root: clsx('flex items-start', {
                '!justify-start': alignment === 'start',
                '!justify-center': alignment === 'center',
                '!justify-end': alignment === 'end',
              }),
              icon: config.sort.hideSortIcon ? 'hidden' : 'self-start',
            }}
            active={orderBy === config.columnKey}
            disabled={isDataLoading}
            direction={direction}
            hideSortIcon={config.sort.hideSortIcon}
            onClick={sortOnClick}>
            {cellContent}
          </TableSortLabel>
        )}
      </span>
    </TableHeaderCell>
  );
};
export default GenericTableHeaderCell;
