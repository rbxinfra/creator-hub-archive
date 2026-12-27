import type { RefObject } from 'react';
import { useCallback, useMemo } from 'react';
import { createTableColumnDragGhost, getTableColumnReorderItems } from './tableColumnDragDom';
import { applyTableColumnOrder, isSameTableColumnOrder } from './tableColumnOrder';
import type { TableColumnConfig } from './types/GenericColumnType';
import type {
  LinkedTableColumnDrag,
  TableColumnReorderHandlers,
} from './useTableColumnReorderSurface';
import useTableColumnReorderSurface from './useTableColumnReorderSurface';

const DRAGGED_COLUMN_OPACITY = 0.28;

export type TableColumnReordering = TableColumnReorderHandlers & {
  readonly ghostRef: RefObject<HTMLDivElement | null>;
  readonly linkedDrag: LinkedTableColumnDrag | null;
};

type UseTableColumnReorderingArgs<TColumnKey extends string | number> = {
  readonly columnConfigs: TableColumnConfig<TColumnKey>[];
  readonly reorderableColumnKeys: readonly TColumnKey[] | undefined;
  readonly onColumnOrderChange: ((columnKeys: readonly TColumnKey[]) => void) | undefined;
  readonly tableContainerRef: RefObject<HTMLDivElement | null>;
};

/**
 * Table side of a column drag. Headers and body cells render from the same
 * preview order, which also follows drags started in a linked surface such as
 * the chart configurator's column list.
 */
const useTableColumnReordering = <TColumnKey extends string | number>({
  columnConfigs,
  reorderableColumnKeys,
  onColumnOrderChange,
  tableContainerRef,
}: UseTableColumnReorderingArgs<TColumnKey>) => {
  const renderedReorderableKeys = useMemo(() => {
    if (!reorderableColumnKeys || !onColumnOrderChange) {
      return undefined;
    }
    const reorderableKeyIds = new Set(reorderableColumnKeys.map(String));
    return columnConfigs.flatMap((config) =>
      reorderableKeyIds.has(String(config.columnKey)) ? [config.columnKey] : [],
    );
  }, [columnConfigs, onColumnOrderChange, reorderableColumnKeys]);

  const handleRenderedColumnOrderChange = useCallback(
    (renderedKeys: readonly TColumnKey[]) => {
      if (!reorderableColumnKeys || !onColumnOrderChange) {
        return;
      }
      // Keys hidden from the table keep their slots among the reorderable keys.
      const nextKeys = applyTableColumnOrder(reorderableColumnKeys, renderedKeys, (key) => key);
      if (!isSameTableColumnOrder(nextKeys, reorderableColumnKeys)) {
        onColumnOrderChange(nextKeys);
      }
    },
    [onColumnOrderChange, reorderableColumnKeys],
  );

  const {
    columnKeys: orderedReorderableKeys,
    reordering: handlers,
    ghostRef,
    linkedDrag,
  } = useTableColumnReorderSurface({
    surfaceId: 'table',
    axis: 'x',
    columnKeys: renderedReorderableKeys,
    onColumnOrderChange: handleRenderedColumnOrderChange,
    containerRef: tableContainerRef,
    getItems: getTableColumnReorderItems,
    createGhost: createTableColumnDragGhost,
    placeholderOpacity: DRAGGED_COLUMN_OPACITY,
  });

  const orderedColumnConfigs = useMemo(
    () =>
      orderedReorderableKeys === renderedReorderableKeys || !orderedReorderableKeys
        ? columnConfigs
        : applyTableColumnOrder(
            columnConfigs,
            orderedReorderableKeys,
            (config) => config.columnKey,
          ),
    [columnConfigs, orderedReorderableKeys, renderedReorderableKeys],
  );

  const reordering = useMemo<TableColumnReordering | undefined>(
    () => (handlers ? { ...handlers, ghostRef, linkedDrag } : undefined),
    [ghostRef, handlers, linkedDrag],
  );

  return { columnConfigs: orderedColumnConfigs, reordering };
};

export default useTableColumnReordering;
