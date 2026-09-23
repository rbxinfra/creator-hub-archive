import type { RefObject } from 'react';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { UniqueIdentifier } from '@dnd-kit/abstract';
import type { ColumnDragGhost } from './tableColumnDragDom';
import { getClippingAncestors, placeLinkedDragGhost } from './tableColumnDragDom';
import type { TableColumnDragSurfaceId } from './TableColumnDragLinkContext';
import { useTableColumnDragLink } from './TableColumnDragLinkContext';
import type { ReorderAxis } from './tableColumnLinkedGhostPlacement';
import {
  applyTableColumnOrder,
  isSameTableColumnOrder,
  moveTableColumnKey,
} from './tableColumnOrder';
import type { ReorderAnimationItems } from './tableColumnReorderAnimation';
import {
  TABLE_COLUMN_DRAG_DURATION_MS,
  TABLE_COLUMN_DRAG_EASING,
  playReorderAnimation,
  prefersReducedMotion,
} from './tableColumnReorderAnimation';

type ColumnDragEntity = {
  readonly id: UniqueIdentifier;
  readonly element?: Element;
};

type ColumnDragOperation = {
  readonly operation: {
    readonly source: ColumnDragEntity | null;
    readonly target?: ColumnDragEntity | null;
  };
};

type ColumnDragOverEvent = ColumnDragOperation & {
  preventDefault: () => void;
};

type ColumnDragEndEvent = ColumnDragOperation & {
  readonly canceled: boolean;
};

type ColumnDragManager = {
  readonly actions: {
    setDropTarget: (id: UniqueIdentifier) => Promise<boolean>;
  };
  readonly collisionObserver: {
    disable: () => void;
    enable: () => void;
  };
  readonly renderer: {
    readonly rendering: Promise<void>;
  };
};

export type TableColumnReorderHandlers = {
  /** Ghost shown in this surface's drag overlay while it is the drag origin. */
  readonly ghost: ColumnDragGhost | null;
  readonly onBeforeDragStart: (event: ColumnDragOperation) => void;
  readonly onDragOver: (event: ColumnDragOverEvent, manager: ColumnDragManager) => void;
  readonly onDragEnd: (event: ColumnDragEndEvent) => void;
};

export type LinkedTableColumnDrag = {
  /** Mirrors the column dragged on another surface. */
  readonly ghost: ColumnDragGhost;
  readonly popoverRef: RefObject<HTMLDivElement | null>;
};

type UseTableColumnReorderSurfaceArgs<TColumnKey extends string | number> = {
  readonly surfaceId: TableColumnDragSurfaceId;
  readonly axis: ReorderAxis;
  /** Reorderable keys in committed render order; `undefined` disables reordering. */
  readonly columnKeys: readonly TColumnKey[] | undefined;
  readonly onColumnOrderChange: ((columnKeys: readonly TColumnKey[]) => void) | undefined;
  readonly containerRef: RefObject<HTMLElement | null>;
  readonly getItems: (
    container: HTMLElement,
    columnKeys: readonly string[],
  ) => ReorderAnimationItems;
  readonly createGhost: (element: Element | undefined) => ColumnDragGhost | null;
  /** Opacity of the dragged item's slot while its ghost is away. */
  readonly placeholderOpacity: number;
  /** Runs synchronously before any ghost is cloned from this surface. */
  readonly onBeforeDrag?: () => void;
};

/**
 * One side of a linked table column drag. React renders the preview order, so
 * dnd-kit never moves nodes behind React's back, and every order change
 * slides items from where they were on screen to their new slot.
 */
const useTableColumnReorderSurface = <TColumnKey extends string | number>({
  surfaceId,
  axis,
  columnKeys,
  onColumnOrderChange,
  containerRef,
  getItems,
  createGhost,
  placeholderOpacity,
  onBeforeDrag,
}: UseTableColumnReorderSurfaceArgs<TColumnKey>) => {
  const link = useTableColumnDragLink();
  const { session } = link;
  const isEnabled = columnKeys !== undefined && onColumnOrderChange !== undefined;
  const [ghost, setGhost] = useState<ColumnDragGhost | null>(null);
  const [linkedGhost, setLinkedGhost] = useState<ColumnDragGhost | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const linkedGhostRef = useRef<HTMLDivElement>(null);
  const linkedClippingAncestorsRef = useRef<HTMLElement[]>([]);

  const columnKeyIds = useMemo(() => new Set((columnKeys ?? []).map(String)), [columnKeys]);
  const orderedColumnKeys = useMemo(() => {
    if (!columnKeys || !session) {
      return columnKeys;
    }
    const previewKeys = applyTableColumnOrder(columnKeys, session.columnKeys, String);
    return isSameTableColumnOrder(previewKeys, columnKeys) ? columnKeys : previewKeys;
  }, [columnKeys, session]);
  const orderedColumnKeyIds = useMemo(
    () => (orderedColumnKeys ?? []).map(String),
    [orderedColumnKeys],
  );

  const latestRef = useRef({
    orderedColumnKeyIds,
    columnKeyIds,
    getItems,
    createGhost,
    onBeforeDrag,
  });
  useLayoutEffect(() => {
    latestRef.current = { orderedColumnKeyIds, columnKeyIds, getItems, createGhost, onBeforeDrag };
  });

  const getRenderedItems = useCallback((): ReorderAnimationItems => {
    const container = containerRef.current;
    const latest = latestRef.current;
    return container ? latest.getItems(container, latest.orderedColumnKeyIds) : new Map();
  }, [containerRef]);

  useEffect(() => {
    if (!isEnabled) {
      return undefined;
    }
    return link.registerSurface(surfaceId, {
      axis,
      getItems: getRenderedItems,
      getDragGhostElement: () => ghostRef.current,
      startLinkedDrag: (columnKey) => {
        const latest = latestRef.current;
        const container = containerRef.current;
        if (!container || !latest.columnKeyIds.has(columnKey)) {
          setLinkedGhost(null);
          return;
        }
        latest.onBeforeDrag?.();
        linkedClippingAncestorsRef.current = getClippingAncestors(container);
        setLinkedGhost(
          latest.createGhost(latest.getItems(container, [columnKey]).get(columnKey)?.measure),
        );
      },
      placeLinkedGhost: (position) => {
        placeLinkedDragGhost(linkedGhostRef.current, position, linkedClippingAncestorsRef.current);
      },
    });
  }, [axis, containerRef, getRenderedItems, isEnabled, link, surfaceId]);

  const handleBeforeDragStart = useCallback(
    ({ operation: { source } }: ColumnDragOperation) => {
      const columnKey = source ? String(source.id) : undefined;
      if (columnKey === undefined || !columnKeyIds.has(columnKey)) {
        return;
      }
      onBeforeDrag?.();
      // dnd-kit ignores pointer moves until this handler's render commits, and
      // runs it as an interruptible transition; render it now so the ghost
      // follows the pointer from the first move.
      flushSync(() => {
        setGhost(createGhost(source?.element));
        link.startDrag(surfaceId, columnKey, orderedColumnKeyIds);
      });
    },
    [columnKeyIds, createGhost, link, onBeforeDrag, orderedColumnKeyIds, surfaceId],
  );

  const handleDragOver = useCallback(
    (event: ColumnDragOverEvent, manager: ColumnDragManager) => {
      // Keep React as the only writer of item order; OptimisticSortingPlugin
      // skips its DOM move for prevented events.
      event.preventDefault();
      const current = link.getSession();
      const { source, target } = event.operation;
      const targetKey = target ? String(target.id) : undefined;
      if (
        current?.origin !== surfaceId ||
        !source ||
        targetKey === undefined ||
        !columnKeyIds.has(targetKey)
      ) {
        return;
      }
      const previewKeys = moveTableColumnKey(current.columnKeys, current.columnKey, targetKey);
      if (!previewKeys) {
        return;
      }
      link.previewDrag(previewKeys);
      // Same hand-off as OptimisticSortingPlugin: once the new order commits,
      // retarget the source so collisions against stale shapes cannot bounce
      // the item straight back.
      manager.collisionObserver.disable();
      void manager.renderer.rendering
        .then(() => manager.actions.setDropTarget(source.id))
        .finally(() => manager.collisionObserver.enable());
    },
    [columnKeyIds, link, surfaceId],
  );

  const handleDragEnd = useCallback(
    (event: ColumnDragEndEvent) => {
      const finished = link.getSession();
      link.endDrag({ canceled: event.canceled });
      if (event.canceled || finished?.origin !== surfaceId || !columnKeys || !onColumnOrderChange) {
        return;
      }
      const nextKeys = applyTableColumnOrder(columnKeys, finished.columnKeys, String);
      if (!isSameTableColumnOrder(nextKeys, columnKeys)) {
        onColumnOrderChange(nextKeys);
      }
    },
    [columnKeys, link, onColumnOrderChange, surfaceId],
  );

  const orderSignature = orderedColumnKeyIds.join('\u0000');
  const renderedOrderSignatureRef = useRef(orderSignature);
  useLayoutEffect(() => {
    if (renderedOrderSignatureRef.current === orderSignature) {
      return;
    }
    renderedOrderSignatureRef.current = orderSignature;
    const snapshot = link.takeReorderSnapshot(surfaceId);
    if (snapshot) {
      playReorderAnimation(snapshot, getRenderedItems());
    }
  }, [getRenderedItems, link, orderSignature, surfaceId]);

  const placeholderColumnKey =
    session?.phase === 'dragging' && columnKeyIds.has(session.columnKey) ? session.columnKey : null;
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (placeholderColumnKey === null || !container) {
      return undefined;
    }
    const targets =
      latestRef.current.getItems(container, [placeholderColumnKey]).get(placeholderColumnKey)
        ?.targets ?? [];
    const opacity = String(placeholderOpacity);
    targets.forEach((target) => {
      target.style.opacity = opacity;
    });
    return () => {
      const duration = prefersReducedMotion() ? 0 : TABLE_COLUMN_DRAG_DURATION_MS;
      targets.forEach((target) => {
        target.style.opacity = '';
        // Fade back in while the ghost settles so the slot never blinks when the ghost hides.
        if (typeof target.animate === 'function') {
          target.animate([{ opacity }, { opacity: 1 }], {
            duration,
            easing: TABLE_COLUMN_DRAG_EASING,
          });
        }
      });
    };
  }, [containerRef, placeholderColumnKey, placeholderOpacity]);

  const reordering = useMemo<TableColumnReorderHandlers | undefined>(
    () =>
      isEnabled
        ? {
            ghost,
            onBeforeDragStart: handleBeforeDragStart,
            onDragOver: handleDragOver,
            onDragEnd: handleDragEnd,
          }
        : undefined,
    [ghost, handleBeforeDragStart, handleDragEnd, handleDragOver, isEnabled],
  );

  const isLinkedDragActive =
    isEnabled && session !== null && session.origin !== surfaceId && linkedGhost !== null;
  const linkedDrag = useMemo<LinkedTableColumnDrag | null>(
    () =>
      isLinkedDragActive && linkedGhost ? { ghost: linkedGhost, popoverRef: linkedGhostRef } : null,
    [isLinkedDragActive, linkedGhost],
  );

  // `ghostRef` must be attached to the drag overlay's ghost so linked surfaces can follow it.
  return { columnKeys: orderedColumnKeys, reordering, ghostRef, linkedDrag };
};

export default useTableColumnReorderSurface;
