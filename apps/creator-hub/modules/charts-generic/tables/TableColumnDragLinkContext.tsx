import type { FC, ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ReorderAxis } from './tableColumnLinkedGhostPlacement';
import { getLinkedGhostPosition } from './tableColumnLinkedGhostPlacement';
import { isSameTableColumnOrder } from './tableColumnOrder';
import type { ReorderAnimationItems, ReorderPosition } from './tableColumnReorderAnimation';
import {
  TABLE_COLUMN_DRAG_DURATION_MS,
  captureReorderPositions,
  getLayoutBox,
} from './tableColumnReorderAnimation';

// Upper bound for the drop animation, in case the dragged ghost never unmounts.
const MAX_DROP_DURATION_MS = TABLE_COLUMN_DRAG_DURATION_MS * 2;
// Snapshots older than this belong to an order change that never rendered.
const MAX_REORDER_SNAPSHOT_AGE_MS = 1000;

export type TableColumnDragSurfaceId = 'configurator' | 'table';

export type TableColumnDragSession = {
  readonly origin: TableColumnDragSurfaceId;
  readonly columnKey: string;
  /** Preview order in the origin surface's key space. */
  readonly columnKeys: readonly string[];
  readonly initialColumnKeys: readonly string[];
  /** `dropping` lasts until the dragged ghost has settled into its slot. */
  readonly phase: 'dragging' | 'dropping';
};

export type TableColumnDragSurface = {
  readonly axis: ReorderAxis;
  readonly getItems: () => ReorderAnimationItems;
  /** The ghost that follows the pointer while this surface is the drag origin. */
  readonly getDragGhostElement: () => Element | null;
  /** Called on every other surface when a drag starts. */
  readonly startLinkedDrag: (columnKey: string) => void;
  readonly placeLinkedGhost: (position: ReorderPosition | null) => void;
};

export type TableColumnDragLink = {
  readonly session: TableColumnDragSession | null;
  readonly getSession: () => TableColumnDragSession | null;
  readonly startDrag: (
    origin: TableColumnDragSurfaceId,
    columnKey: string,
    columnKeys: readonly string[],
  ) => void;
  readonly previewDrag: (columnKeys: readonly string[]) => void;
  readonly endDrag: (options: { readonly canceled: boolean }) => void;
  readonly registerSurface: (
    surfaceId: TableColumnDragSurfaceId,
    surface: TableColumnDragSurface,
  ) => () => void;
  /** Positions captured just before the latest preview change, consumed once per surface. */
  readonly takeReorderSnapshot: (
    surfaceId: TableColumnDragSurfaceId,
  ) => ReadonlyMap<string, ReorderPosition> | null;
};

const getVisibleBox = (element: Element | null) => {
  if (!element) {
    return null;
  }
  const box = element.getBoundingClientRect();
  return box.width > 0 && box.height > 0 ? box : null;
};

const toSlots = (items: ReorderAnimationItems) =>
  Array.from(items, ([key, { measure }]) => ({ key, box: getLayoutBox(measure) }));

const useTableColumnDragLinkController = (): TableColumnDragLink => {
  const [session, setSession] = useState<TableColumnDragSession | null>(null);
  const sessionRef = useRef<TableColumnDragSession | null>(null);
  const surfacesRef = useRef(new Map<TableColumnDragSurfaceId, TableColumnDragSurface>());
  const snapshotsRef = useRef(
    new Map<
      TableColumnDragSurfaceId,
      { readonly positions: ReadonlyMap<string, ReorderPosition>; readonly capturedAt: number }
    >(),
  );
  const frameRef = useRef(0);
  const dropStartedAtRef = useRef(0);

  const updateSession = useCallback((next: TableColumnDragSession | null) => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const stopLinkedGhostLoop = useCallback(() => {
    window.cancelAnimationFrame(frameRef.current);
    frameRef.current = 0;
  }, []);

  const finishDrag = useCallback(() => {
    stopLinkedGhostLoop();
    surfacesRef.current.forEach((surface) => surface.placeLinkedGhost(null));
    updateSession(null);
  }, [stopLinkedGhostLoop, updateSession]);

  const syncLinkedGhosts = useCallback(
    function syncFrame() {
      frameRef.current = 0;
      const current = sessionRef.current;
      if (!current) {
        return;
      }
      const origin = surfacesRef.current.get(current.origin);
      const ghostBox = getVisibleBox(origin?.getDragGhostElement() ?? null);
      const isDropSettled =
        current.phase === 'dropping' &&
        (!ghostBox || performance.now() - dropStartedAtRef.current > MAX_DROP_DURATION_MS);
      if (!origin || isDropSettled) {
        finishDrag();
        return;
      }
      const originSlots = ghostBox ? toSlots(origin.getItems()) : [];
      surfacesRef.current.forEach((surface, surfaceId) => {
        if (surfaceId === current.origin) {
          return;
        }
        surface.placeLinkedGhost(
          ghostBox
            ? getLinkedGhostPosition({
                columnKey: current.columnKey,
                ghostBox,
                originAxis: origin.axis,
                originSlots,
                linkedAxis: surface.axis,
                linkedSlots: toSlots(surface.getItems()),
              })
            : null,
        );
      });
      frameRef.current = window.requestAnimationFrame(syncFrame);
    },
    [finishDrag],
  );

  const captureReorderSnapshots = useCallback(() => {
    const capturedAt = performance.now();
    surfacesRef.current.forEach((surface, surfaceId) => {
      snapshotsRef.current.set(surfaceId, {
        positions: captureReorderPositions(surface.getItems()),
        capturedAt,
      });
    });
  }, []);

  const startDrag = useCallback<TableColumnDragLink['startDrag']>(
    (origin, columnKey, columnKeys) => {
      stopLinkedGhostLoop();
      surfacesRef.current.forEach((surface, surfaceId) => {
        if (surfaceId !== origin) {
          surface.startLinkedDrag(columnKey);
        }
      });
      updateSession({
        origin,
        columnKey,
        columnKeys,
        initialColumnKeys: columnKeys,
        phase: 'dragging',
      });
      frameRef.current = window.requestAnimationFrame(syncLinkedGhosts);
    },
    [stopLinkedGhostLoop, syncLinkedGhosts, updateSession],
  );

  const previewDrag = useCallback<TableColumnDragLink['previewDrag']>(
    (columnKeys) => {
      const current = sessionRef.current;
      if (!current || isSameTableColumnOrder(current.columnKeys, columnKeys)) {
        return;
      }
      captureReorderSnapshots();
      updateSession({ ...current, columnKeys });
    },
    [captureReorderSnapshots, updateSession],
  );

  const endDrag = useCallback<TableColumnDragLink['endDrag']>(
    ({ canceled }) => {
      const current = sessionRef.current;
      if (!current) {
        return;
      }
      const columnKeys = canceled ? current.initialColumnKeys : current.columnKeys;
      if (!isSameTableColumnOrder(current.columnKeys, columnKeys)) {
        captureReorderSnapshots();
      }
      dropStartedAtRef.current = performance.now();
      updateSession({ ...current, columnKeys, phase: 'dropping' });
      if (frameRef.current === 0) {
        frameRef.current = window.requestAnimationFrame(syncLinkedGhosts);
      }
    },
    [captureReorderSnapshots, syncLinkedGhosts, updateSession],
  );

  const registerSurface = useCallback<TableColumnDragLink['registerSurface']>(
    (surfaceId, surface) => {
      surfacesRef.current.set(surfaceId, surface);
      return () => {
        if (surfacesRef.current.get(surfaceId) === surface) {
          surfacesRef.current.delete(surfaceId);
        }
      };
    },
    [],
  );

  const takeReorderSnapshot = useCallback<TableColumnDragLink['takeReorderSnapshot']>(
    (surfaceId) => {
      const snapshot = snapshotsRef.current.get(surfaceId);
      snapshotsRef.current.delete(surfaceId);
      return snapshot && performance.now() - snapshot.capturedAt < MAX_REORDER_SNAPSHOT_AGE_MS
        ? snapshot.positions
        : null;
    },
    [],
  );

  const getSession = useCallback(() => sessionRef.current, []);

  useEffect(() => stopLinkedGhostLoop, [stopLinkedGhostLoop]);

  return useMemo(
    () => ({
      session,
      getSession,
      startDrag,
      previewDrag,
      endDrag,
      registerSurface,
      takeReorderSnapshot,
    }),
    [endDrag, getSession, previewDrag, registerSurface, session, startDrag, takeReorderSnapshot],
  );
};

const TableColumnDragLinkContext = createContext<TableColumnDragLink | null>(null);

/**
 * Links every table column reorder surface below it (e.g. the configurator's
 * column list and the preview table) into one drag session, so dragging on
 * either side previews the new order and shows a ghost on both.
 */
export const TableColumnDragLinkProvider: FC<{ readonly children: ReactNode }> = ({ children }) => {
  const link = useTableColumnDragLinkController();
  return (
    <TableColumnDragLinkContext.Provider value={link}>
      {children}
    </TableColumnDragLinkContext.Provider>
  );
};

/** The surrounding linked drag session, or a private one when no provider is mounted. */
export const useTableColumnDragLink = (): TableColumnDragLink => {
  const linked = useContext(TableColumnDragLinkContext);
  const standalone = useTableColumnDragLinkController();
  return linked ?? standalone;
};
