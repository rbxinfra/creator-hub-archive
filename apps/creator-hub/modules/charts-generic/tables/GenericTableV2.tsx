import type { ReactElement, ReactNode } from 'react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { clsx, Table, useResolvedColorMode } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { darkTheme, lightTheme, TableContainer } from '@rbx/ui';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { Flex } from '@modules/miscellaneous/components/Flex';
import type ChartFooter from '../charts/ChartFooter';
import type { GenericChartState } from '../charts/types/ChartTypes';
import useLocale from '../context/useLocale';
import formatCellContent from './formatCellContent';
import { formatCellBackgroundStyle, formatCellTextStyle } from './formatCellStyles';
import GenericTableBodyWrapper from './GenericTableBodyWrapper';
import GenericTableCell from './GenericTableCell';
import { CompactTableQuery, useTableMediaQuery } from './GenericTableCell.styles';
import GenericTableColumnReordering from './GenericTableColumnReordering';
import GenericTableHeaderRows from './GenericTableHeaderRow';
import GenericTablePagination from './GenericTablePagination';
import GenericTableRow from './GenericTableRow';
import { tableClasses } from './GenericTableV2.styles';
import useLocalPaginatedAdapter from './hooks/useLocalPaginatedAdapter';
import TableRowExpansionButton from './TableRowExpansionButton';
import { getComparator } from './tableSortUtils';
import type { TableColumnConfig } from './types/GenericColumnType';
import { ColumnTypeToAlign, resolveTableColumnTitle } from './types/GenericColumnType';
import type {
  GenericTableV2Config,
  CellDataType,
  GenericTableV2ExpandedRowCellSpec,
} from './types/GenericTableType';
import type { TableSortOrder } from './types/TableSort';
import useTableColumnReordering from './useTableColumnReordering';

const DefaultTablePageSizeOptions = [10, 25, 50, 100];
const defaultGetRowKey = <
  TColumnKey extends string | number,
  TActionType extends string,
  TActionOn = string,
>(
  rowInfo: Map<TColumnKey, CellDataType<TActionType, TActionOn>>,
) => {
  // Using just the first column key cannot guarantee uniqueness
  return JSON.stringify(Array.from(rowInfo.entries()));
};

function validateColumnKeys<TColumnKey extends string | number>(
  columnConfigs: TableColumnConfig<TColumnKey>[],
) {
  // Validate column keys are unique
  const columnKeys = columnConfigs.map((config) => config.columnKey);
  const uniqueColumnKeys = new Set(columnKeys);
  if (uniqueColumnKeys.size !== columnKeys.length) {
    const duplicates = new Set(
      columnKeys.filter((key, index) => columnKeys.indexOf(key) !== index),
    );
    throw new Error(`Duplicate column keys found: ${Array.from(duplicates).join(', ')}`);
  }
}

const SkipRowExpansionToggleSelector =
  'button, a, input, select, textarea, [role="button"], [role="link"], [role="menu"], [role="menuitem"], .MuiModal-root, .MuiPopover-root, .MuiMenu-root, [data-disable-row-expansion-toggle="true"]';

const shouldSkipRowExpansionToggle = (eventTarget: EventTarget | null) => {
  if (!(eventTarget instanceof Element)) {
    return false;
  }
  return eventTarget.closest(SkipRowExpansionToggleSelector) !== null;
};

const resolveExpansionToggleColumnIndex = <TColumnKey extends string | number>(
  renderedColumnConfigs: TableColumnConfig<TColumnKey>[],
  visibleColumnIndices: number[],
  expansionTogglePlacement: TColumnKey | undefined,
): number => {
  const firstVisibleColIndex = visibleColumnIndices[0] ?? 0;
  const lastVisibleColIndex =
    visibleColumnIndices[visibleColumnIndices.length - 1] ??
    Math.max(0, renderedColumnConfigs.length - 1);
  if (expansionTogglePlacement === undefined) {
    return firstVisibleColIndex;
  }
  return (
    visibleColumnIndices.find(
      (idx) => renderedColumnConfigs[idx]?.columnKey === expansionTogglePlacement,
    ) ?? lastVisibleColIndex
  );
};

const isExpandedRowCellSpec = <TActionType extends string, TActionOn = string>(
  value:
    | GenericTableV2ExpandedRowCellSpec<TActionType, TActionOn>
    | CellDataType<TActionType, TActionOn>,
): value is GenericTableV2ExpandedRowCellSpec<TActionType, TActionOn> =>
  'cellData' in value || 'colSpan' in value || 'skipCell' in value;

const normalizeExpandedRowCellSpec = <TActionType extends string, TActionOn = string>(
  value:
    | GenericTableV2ExpandedRowCellSpec<TActionType, TActionOn>
    | CellDataType<TActionType, TActionOn>
    | null
    | undefined,
): GenericTableV2ExpandedRowCellSpec<TActionType, TActionOn> => {
  if (value === null || value === undefined) {
    return { cellData: null };
  }
  if (isExpandedRowCellSpec(value)) {
    return {
      cellData: value.cellData ?? null,
      colSpan: value.colSpan,
      skipCell: value.skipCell,
    };
  }
  return { cellData: value };
};

type GenericV2TableProps<
  TColumnKey extends string | number,
  TActionType extends string,
  TActionOn = string,
> = GenericChartState &
  GenericTableV2Config<TColumnKey, TActionType, TActionOn> & {
    isInTabSwitchedContext?: boolean;
    classes?: {
      tableContainer?: string;
    };
    emptyStateTableHeight?: number;
    footer?: ReactElement<typeof ChartFooter>;
    rowRange?: { start: number; end: number };
    isDataLoading?: boolean;
  };

const GenericTableV2 = <
  TColumnKey extends string | number,
  TActionType extends string = string,
  TActionOn = string,
>({
  rowData,
  columnConfigs,
  pagination,
  tableConfig,
  showNoDataMessage,
  tableHeader,
  isInTabSwitchedContext,
  classes,
  emptyStateTableHeight,
  footer,
  getRowKey = defaultGetRowKey,
  rowRange,
  getIsRowSelected,
  rowExpansion,
  reorderableColumnKeys,
  onColumnOrderChange,
  ...otherProps
}: GenericV2TableProps<TColumnKey, TActionType, TActionOn>) => {
  validateColumnKeys(columnConfigs);

  const { translate } = useTranslationWrapper(useTranslation());
  const currentTheme = useResolvedColorMode();
  const theme = currentTheme === 'dark' ? darkTheme : lightTheme;
  const locale = useLocale();
  const {
    tableLayout,
    stickyFirstCellInRow,
    stickyLastCellInRow,
    withColumnDivider,
    tableContainerBorder,
    reorderableTableFrame,
    reorderableTableFrameBorder,
    reorderableTableContainer,
    tabbedTableContainer,
    disabledRow,
  } = tableClasses;
  const isCompactView = useTableMediaQuery(CompactTableQuery);

  const defaultActiveSortColumnKey = tableConfig?.defaultActiveSort;
  const defaultActiveSortDirection = columnConfigs.find(
    (config) => config.columnKey === defaultActiveSortColumnKey,
  )?.sort?.direction;
  const [order, setOrder] = useState<TableSortOrder | undefined>(
    defaultActiveSortDirection ?? undefined,
  );
  const [orderBy, setOrderBy] = useState<TColumnKey | undefined>(defaultActiveSortColumnKey);

  // Adjust order/orderBy during render when defaultActiveSort's primitive
  // (columnKey, direction) pair changes. Do not key off columnConfigs identity
  // or a user-driven sort toggle is clobbered on unrelated parent re-renders.
  const [prevDefaultActiveSortColumnKey, setPrevDefaultActiveSortColumnKey] = useState(
    defaultActiveSortColumnKey,
  );
  const [prevDefaultActiveSortDirection, setPrevDefaultActiveSortDirection] = useState(
    defaultActiveSortDirection,
  );
  if (
    prevDefaultActiveSortColumnKey !== defaultActiveSortColumnKey ||
    prevDefaultActiveSortDirection !== defaultActiveSortDirection
  ) {
    setPrevDefaultActiveSortColumnKey(defaultActiveSortColumnKey);
    setPrevDefaultActiveSortDirection(defaultActiveSortDirection);
    setOrder(defaultActiveSortDirection ?? undefined);
    setOrderBy(defaultActiveSortColumnKey);
  }

  const handleGenericSortOnClick = useCallback(
    (key: TColumnKey, sortOrder?: TableSortOrder) => {
      const columnConfig = columnConfigs.find((config) => config.columnKey === key);
      if (!columnConfig?.sort) {
        return;
      }
      if (columnConfig.sort.onClick) {
        columnConfig.sort.onClick(key, sortOrder);
      }
      setOrderBy(key);
      setOrder(sortOrder);
    },
    [columnConfigs],
  );

  const comparator = useMemo(() => {
    const withoutSortLabelOnClick = !columnConfigs.find((config) => config.columnKey === orderBy)
      ?.sort?.onClick;
    if (order && orderBy && withoutSortLabelOnClick) {
      return getComparator<TColumnKey, TActionType, TActionOn>(order, orderBy);
    }
    return null;
  }, [columnConfigs, order, orderBy]);

  // Filter out hidden columns, this include:
  // 1. Columns with hidden set to true
  // 2. Column keys on endAdormentColumnKeyInCompactView because they will be combined with
  //    the main columns
  const visibleColumnConfigs = useMemo(() => {
    const hiddenColumns: Set<TColumnKey> = new Set();
    columnConfigs.forEach((config) => {
      if (config.hidden) {
        hiddenColumns.add(config.columnKey);
      }
      if (isCompactView && config.endAdormentColumnKeyInCompactView) {
        hiddenColumns.add(config.endAdormentColumnKeyInCompactView);
      }
    });
    return columnConfigs.filter((config) => !hiddenColumns.has(config.columnKey));
  }, [columnConfigs, isCompactView]);
  const tableContainerRef = useRef<HTMLDivElement>(null);
  // During a column drag this is the live preview order, so headers and body
  // cells render from the same list.
  const { columnConfigs: renderedColumnConfigs, reordering: columnReordering } =
    useTableColumnReordering({
      columnConfigs: visibleColumnConfigs,
      reorderableColumnKeys,
      onColumnOrderChange,
      tableContainerRef,
    });

  const sortedParentRows = useMemo(() => {
    const rowDataWithoutSummaryRow = rowData.slice(tableConfig?.firstDataRowIsSummary ? 1 : 0);
    const orderedRows = comparator
      ? rowDataWithoutSummaryRow.sort(comparator)
      : rowDataWithoutSummaryRow;

    const filteredRows = rowRange
      ? orderedRows.slice(rowRange.start, rowRange.end + 1)
      : orderedRows;

    return filteredRows.map((rowInfo, rowIndex) => ({
      rowInfo,
      rowIndex,
      rowKey: getRowKey(rowInfo, rowIndex),
      isRowSelected: !!getIsRowSelected?.(rowInfo, rowIndex),
    }));
  }, [
    rowData,
    tableConfig?.firstDataRowIsSummary,
    comparator,
    rowRange,
    getRowKey,
    getIsRowSelected,
  ]);

  const [uncontrolledExpandedRowKeys, setUncontrolledExpandedRowKeys] = useState<string[]>(
    rowExpansion?.defaultExpandedRowKeys ?? [],
  );

  // Tracks which parent row's expansion group is currently hovered so we can
  // mirror the parent's hover state onto its expanded child rows.
  const [hoveredParentKey, setHoveredParentKey] = useState<string | null>(null);
  const hoveredRowKeyRef = useRef<string | null>(null);
  const expandedRowKeys = rowExpansion?.expandedRowKeys ?? uncontrolledExpandedRowKeys;
  const expandedRowKeySet = useMemo(() => new Set(expandedRowKeys), [expandedRowKeys]);

  // Apply group hover before paint when expansion changes under the pointer.
  useLayoutEffect(() => {
    const hoveredKey = hoveredRowKeyRef.current;
    setHoveredParentKey(
      hoveredKey !== null && expandedRowKeySet.has(hoveredKey) ? hoveredKey : null,
    );
  }, [expandedRowKeySet]);

  const onExpandedRowKeysChange = rowExpansion?.onExpandedRowKeysChange;
  const isExpandedRowsControlled = rowExpansion?.expandedRowKeys !== undefined;
  const updateExpandedRowKeys = useCallback(
    (nextExpandedRowKeys: string[]) => {
      if (!isExpandedRowsControlled) {
        setUncontrolledExpandedRowKeys(nextExpandedRowKeys);
      }
      onExpandedRowKeysChange?.(nextExpandedRowKeys);
    },
    [isExpandedRowsControlled, onExpandedRowKeysChange],
  );

  const toggleRowExpansion = useCallback(
    (rowKey: string) => {
      if (!rowExpansion) {
        return;
      }
      const allowMultipleExpandedRows = rowExpansion.allowMultipleExpandedRows ?? true;
      const isRowExpanded = expandedRowKeySet.has(rowKey);
      let nextExpandedRowKeys: string[];
      if (isRowExpanded) {
        nextExpandedRowKeys = expandedRowKeys.filter((key) => key !== rowKey);
      } else if (allowMultipleExpandedRows) {
        nextExpandedRowKeys = [...expandedRowKeys, rowKey];
      } else {
        nextExpandedRowKeys = [rowKey];
      }
      updateExpandedRowKeys(nextExpandedRowKeys);
    },
    [expandedRowKeySet, expandedRowKeys, rowExpansion, updateExpandedRowKeys],
  );

  const expandedRowColumnsByColumn = rowExpansion?.expandedRowColumnsByColumn;
  const hasExpandedRowColumnsByColumn = useMemo(() => {
    if (!expandedRowColumnsByColumn) {
      return false;
    }
    return visibleColumnConfigs.some(
      (config) => expandedRowColumnsByColumn[config.columnKey] !== undefined,
    );
  }, [expandedRowColumnsByColumn, visibleColumnConfigs]);

  const { paginatedData: defaultPaginatedParentRows, ...defaultPaginationProps } =
    useLocalPaginatedAdapter(sortedParentRows);
  const defaultPaginationBundle = useMemo(
    () => ({
      ...defaultPaginationProps,
      pageSizeOptions: DefaultTablePageSizeOptions,
    }),
    [defaultPaginationProps],
  );

  const { effectiveParentRows, effectivePagination } = useMemo(
    () =>
      pagination === undefined && sortedParentRows.length > Math.min(...DefaultTablePageSizeOptions)
        ? {
            effectiveParentRows: defaultPaginatedParentRows,
            effectivePagination: defaultPaginationBundle,
          }
        : { effectiveParentRows: sortedParentRows, effectivePagination: pagination },
    [defaultPaginatedParentRows, defaultPaginationBundle, pagination, sortedParentRows],
  );

  const renderedRows = useMemo(() => {
    const rowHeightStyle =
      !isCompactView && tableConfig?.rowHeight ? { height: tableConfig?.rowHeight } : undefined;

    return effectiveParentRows.flatMap(({ rowInfo, rowIndex, rowKey, isRowSelected }) => {
      const isRowExpandable =
        hasExpandedRowColumnsByColumn &&
        (rowExpansion?.isRowExpandable?.(rowInfo, rowIndex) ?? true);
      const isRowExpanded = isRowExpandable && expandedRowKeySet.has(rowKey);
      const toggleThisRowExpansion = () => toggleRowExpansion(rowKey);

      const rowExpansionRenderParams = {
        rowInfo,
        rowIndex,
        rowKey,
        isExpanded: isRowExpanded,
        isCompactView,
        toggleRowExpansion: toggleThisRowExpansion,
        columnConfigs: renderedColumnConfigs,
        columnCount: renderedColumnConfigs.length,
      };

      const expansionTogglePlacement = rowExpansion?.expandTogglePlacement;
      const showExpansionToggle = isRowExpandable && (rowExpansion?.showToggleInFirstCell ?? true);
      const visibleColumnIndices = renderedColumnConfigs
        .map((cfg, idx) => ({ cfg, idx }))
        .filter(({ cfg }) => !rowInfo.get(cfg.columnKey)?.skipCell)
        .map(({ idx }) => idx);
      const isToggleBeforeContent = expansionTogglePlacement === undefined;
      const expansionToggleColumnIndex = resolveExpansionToggleColumnIndex(
        renderedColumnConfigs,
        visibleColumnIndices,
        expansionTogglePlacement,
      );

      const isRowDisabled = Array.from(rowInfo.values()).some((cell) => cell?.rowDisabled);
      const isRowHoverEnabled = !!tableConfig?.hover && !isRowDisabled;
      const isGroupHovered = isRowHoverEnabled && isRowExpanded && hoveredParentKey === rowKey;
      const handleGroupMouseEnter = isRowHoverEnabled
        ? () => {
            hoveredRowKeyRef.current = rowKey;
            if (isRowExpanded) {
              setHoveredParentKey(rowKey);
            }
          }
        : undefined;
      const handleGroupMouseLeave = isRowHoverEnabled
        ? () => {
            if (hoveredRowKeyRef.current === rowKey) {
              hoveredRowKeyRef.current = null;
            }
            if (isRowExpanded) {
              setHoveredParentKey((prev) => (prev === rowKey ? null : prev));
            }
          }
        : undefined;

      const parentRow = (
        <GenericTableRow
          key={rowKey}
          className={clsx(
            isRowDisabled && disabledRow,
            // Keep the existing hover fill without updating React state for ordinary rows.
            isRowHoverEnabled && !isRowSelected && 'hover:!bg-[var(--color-state-hover)]',
            isGroupHovered && !isRowSelected && '!bg-[var(--color-state-hover)]',
          )}
          hover={isRowHoverEnabled}
          selected={isRowSelected}
          onMouseEnter={handleGroupMouseEnter}
          onMouseLeave={handleGroupMouseLeave}
          style={rowHeightStyle}
          onClick={
            rowExpansion?.expandOnRowClick && isRowExpandable
              ? (event) => {
                  if (shouldSkipRowExpansionToggle(event.target)) {
                    return;
                  }
                  toggleThisRowExpansion();
                }
              : undefined
          }>
          {renderedColumnConfigs.map((config, colIndex) => {
            const cellValue = rowInfo.get(config.columnKey);
            if (cellValue?.skipCell) {
              return null;
            }
            const formattedContent = formatCellContent(
              cellValue,
              config,
              locale,
              translate,
              false,
              isRowSelected,
            );

            let endAdormentContent: ReactNode | undefined;
            if (isCompactView && config.endAdormentColumnKeyInCompactView) {
              const endAdormentColumnConfig = columnConfigs.find(
                (c) => c.columnKey === config.endAdormentColumnKeyInCompactView,
              );
              if (endAdormentColumnConfig && !endAdormentColumnConfig.hidden) {
                const endAdormentCell = rowInfo.get(endAdormentColumnConfig.columnKey);
                endAdormentContent = formatCellContent(
                  endAdormentCell,
                  endAdormentColumnConfig,
                  locale,
                  translate,
                );
              }
            }

            const cellContent = endAdormentContent ? (
              <Flex justifyContent='space-between' alignItems='center' gap={1}>
                {formattedContent}
                {endAdormentContent}
              </Flex>
            ) : (
              formattedContent
            );
            const toggleContent =
              colIndex === expansionToggleColumnIndex && showExpansionToggle ? (
                <TableRowExpansionButton
                  isExpanded={isRowExpanded}
                  onToggle={toggleThisRowExpansion}
                  compact={rowExpansion?.compactToggle}
                />
              ) : null;
            const toggleWrapper = (
              <span data-disable-row-expansion-toggle='true' className='inline-flex items-center'>
                {toggleContent}
              </span>
            );
            const contentWithOptionalToggle = toggleContent ? (
              <Flex
                className='width-full'
                alignItems='center'
                gap={rowExpansion?.compactToggle ? 12 : 4}>
                {isToggleBeforeContent ? (
                  <>
                    {toggleWrapper}
                    <div className='grow-1 min-width-0'>{cellContent}</div>
                  </>
                ) : (
                  <>
                    <div className='grow-1 min-width-0'>{cellContent}</div>
                    {toggleWrapper}
                  </>
                )}
              </Flex>
            ) : (
              cellContent
            );

            return (
              <GenericTableCell
                data-testid={`${config.columnKey}-${rowIndex}`}
                mobileLabel={
                  colIndex === 0
                    ? undefined
                    : resolveTableColumnTitle(translate, config.titleKey, config.titleOverride)
                }
                align={config.columnAlignment ?? ColumnTypeToAlign[config.columnType]}
                colSpan={cellValue?.colSpan}
                key={config.columnKey}
                data-table-column-key={String(config.columnKey)}
                className={cellValue?.cellOverrideClassName}
                style={{
                  ...(cellValue
                    ? {
                        ...formatCellBackgroundStyle(cellValue, config, theme),
                        ...formatCellTextStyle(cellValue),
                        ...cellValue.cellOverrideStyle,
                      }
                    : undefined),
                }}>
                {contentWithOptionalToggle}
              </GenericTableCell>
            );
          })}
        </GenericTableRow>
      );

      if (!isRowExpanded || !expandedRowColumnsByColumn) {
        return [parentRow];
      }

      const expandedColumnEntries = renderedColumnConfigs.map((config) => {
        const expandedColumnDefinition = expandedRowColumnsByColumn[config.columnKey];
        if (!expandedColumnDefinition) {
          return {
            expandedColumnConfig: config,
            expandedCellSpecs: [],
          };
        }

        const expandedColumnConfig: TableColumnConfig<TColumnKey> = {
          ...config,
          ...expandedColumnDefinition.columnConfig,
          columnKey: config.columnKey,
        };
        if (expandedColumnConfig.hidden) {
          return {
            expandedColumnConfig,
            expandedCellSpecs: [],
          };
        }

        const expandedCellData = expandedColumnDefinition.getCellData(rowExpansionRenderParams);
        let expandedCellSpecs: GenericTableV2ExpandedRowCellSpec<TActionType, TActionOn>[] = [];
        if (Array.isArray(expandedCellData)) {
          expandedCellSpecs = expandedCellData.map((value) =>
            normalizeExpandedRowCellSpec<TActionType, TActionOn>(value),
          );
        } else if (expandedCellData !== undefined && expandedCellData !== null) {
          expandedCellSpecs = [
            normalizeExpandedRowCellSpec<TActionType, TActionOn>(expandedCellData),
          ];
        }
        return {
          expandedColumnConfig,
          expandedCellSpecs,
        };
      });

      const expandedRowCount = expandedColumnEntries.reduce(
        (count, entry) => Math.max(count, entry.expandedCellSpecs.length),
        0,
      );

      if (!expandedRowCount) {
        return [parentRow];
      }

      const expandedRows = Array.from({ length: expandedRowCount }).flatMap(
        (_, expandedRowIndex) => {
          const expandedRowKey = `${rowKey}-expanded-${expandedRowIndex}`;

          let hasExpandedCellContent = false;
          const expandedCells = expandedColumnEntries.map((entry, colIndex) => {
            const expandedCellSpec = entry.expandedCellSpecs[expandedRowIndex];
            if (expandedCellSpec?.skipCell) {
              return null;
            }
            const expandedCellValue = expandedCellSpec?.cellData;
            const hasExpandedCellValue =
              expandedCellValue !== undefined && expandedCellValue !== null;
            // Compact rows are rendered as label/value blocks. Avoid rendering empty blocks.
            if (isCompactView && !hasExpandedCellValue) {
              return null;
            }
            if (hasExpandedCellValue) {
              hasExpandedCellContent = true;
            }
            const expandedCellConfig =
              hasExpandedCellValue &&
              entry.expandedColumnConfig.columnType !== expandedCellValue.type
                ? {
                    ...entry.expandedColumnConfig,
                    columnType: expandedCellValue.type,
                  }
                : entry.expandedColumnConfig;

            const expandedCellView = hasExpandedCellValue
              ? formatCellContent(
                  expandedCellValue,
                  expandedCellConfig,
                  locale,
                  translate,
                  false,
                  isRowSelected,
                )
              : null;
            return (
              <GenericTableCell
                key={`${expandedRowKey}-${String(entry.expandedColumnConfig.columnKey)}`}
                mobileLabel={
                  colIndex === 0
                    ? undefined
                    : resolveTableColumnTitle(
                        translate,
                        entry.expandedColumnConfig.titleKey,
                        entry.expandedColumnConfig.titleOverride,
                      )
                }
                align={
                  expandedCellConfig.columnAlignment ??
                  ColumnTypeToAlign[expandedCellConfig.columnType]
                }
                colSpan={expandedCellSpec?.colSpan}
                data-table-column-key={String(entry.expandedColumnConfig.columnKey)}
                style={{
                  ...(hasExpandedCellValue
                    ? formatCellBackgroundStyle(expandedCellValue, expandedCellConfig, theme)
                    : undefined),
                  ...(hasExpandedCellValue ? formatCellTextStyle(expandedCellValue) : undefined),
                }}>
                {expandedCellView}
              </GenericTableCell>
            );
          });

          if (!hasExpandedCellContent) {
            return [];
          }

          return (
            <GenericTableRow
              key={expandedRowKey}
              className={clsx(
                isRowDisabled && disabledRow,
                isGroupHovered && !isRowSelected && '!bg-[var(--color-state-hover)]',
              )}
              hover={isRowHoverEnabled && !!rowExpansion?.enableExpandedRowHover}
              selected={isRowSelected}
              onMouseEnter={handleGroupMouseEnter}
              onMouseLeave={handleGroupMouseLeave}>
              {expandedCells}
            </GenericTableRow>
          );
        },
      );

      return [parentRow, ...expandedRows];
    });
  }, [
    columnConfigs,
    disabledRow,
    effectiveParentRows,
    expandedRowColumnsByColumn,
    expandedRowKeySet,
    hasExpandedRowColumnsByColumn,
    hoveredParentKey,
    isCompactView,
    locale,
    rowExpansion,
    tableConfig?.hover,
    tableConfig?.rowHeight,
    theme,
    toggleRowExpansion,
    translate,
    renderedColumnConfigs,
  ]);

  const summaryRowContent = useMemo(() => {
    if (!tableConfig?.firstDataRowIsSummary) {
      return undefined;
    }
    const summaryRowData = rowData.length ? rowData[0] : undefined;
    return renderedColumnConfigs.map((config) => {
      const cellValue = summaryRowData?.get(config.columnKey);
      return cellValue ? formatCellContent(cellValue, config, locale, translate, true) : '';
    });
  }, [locale, rowData, tableConfig?.firstDataRowIsSummary, translate, renderedColumnConfigs]);

  const tableContent = (
    <TableContainer
      ref={tableContainerRef}
      data-table-column-reorder-boundary
      className={clsx(
        {
          [tableContainerBorder]:
            onColumnOrderChange === undefined && (tableConfig?.tableBorder ?? true),
          [reorderableTableContainer]: onColumnOrderChange !== undefined,
          [tabbedTableContainer]: onColumnOrderChange === undefined && isInTabSwitchedContext,
        },
        'width-full scroll-x [&>div]:bg-none',
        classes?.tableContainer,
      )}>
      <Table
        className={clsx(tableLayout, {
          [withColumnDivider]: !!tableConfig?.columnDivider,
          [stickyFirstCellInRow]: !!tableConfig?.stickyFirstColumn,
          [stickyLastCellInRow]: !!tableConfig?.stickyLastColumn,
          'medium:[&_thead_th]:sticky medium:[&_thead_th]:top-[0px] medium:[&_thead_th]:[z-index:2] medium:[&_thead_th]:bg-surface-0':
            !!tableConfig?.stickyHeader,
        })}
        hasDivider={false}
        size='Small'>
        <GenericTableHeaderRows
          columnConfigs={renderedColumnConfigs}
          order={order}
          orderBy={orderBy}
          onSort={handleGenericSortOnClick}
          summaryRowContent={summaryRowContent}
          isDataLoading={otherProps.isDataLoading}
          reorderableColumnKeys={reorderableColumnKeys}
          onColumnOrderChange={onColumnOrderChange}
        />
        <GenericTableBodyWrapper
          isV2
          columns={renderedColumnConfigs.length}
          showNoDataMessage={showNoDataMessage ?? effectivePagination?.total === 0}
          emptyStateTableHeight={emptyStateTableHeight}
          {...otherProps}>
          {renderedRows}
        </GenericTableBodyWrapper>
      </Table>
    </TableContainer>
  );

  return (
    <div className='flex flex-row wrap width-full'>
      {tableHeader && <div className='width-full'>{tableHeader}</div>}
      <GenericTableColumnReordering reordering={columnReordering}>
        {onColumnOrderChange === undefined ? (
          tableContent
        ) : (
          <div
            className={clsx(reorderableTableFrame, {
              [reorderableTableFrameBorder]: tableConfig?.tableBorder ?? true,
              [tabbedTableContainer]: isInTabSwitchedContext,
            })}>
            {tableContent}
          </div>
        )}
      </GenericTableColumnReordering>
      {effectivePagination && (
        <div className='flex flex-row wrap width-full justify-end'>
          <GenericTablePagination {...effectivePagination} component='div' />
        </div>
      )}
      <span className='[display:contents]'>{footer}</span>
    </div>
  );
};

export default GenericTableV2;
