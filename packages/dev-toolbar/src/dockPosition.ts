import type { CSSProperties } from 'react';

/**
 * Where the dock sits, measured from the viewport edges nearest to it, so it keeps its place as
 * the viewport resizes. `center` is horizontally centered and `middle` vertically centered (only
 * on a side edge); their `offset` is unused.
 */
export type DockPosition = {
  x: { edge: 'left' | 'center' | 'right'; offset: number };
  y: { edge: 'top' | 'middle' | 'bottom'; offset: number };
};

type Box = { left: number; top: number; width: number; height: number };
type Size = { width: number; height: number };

// A docked dock's distance from its edges.
export const DOCK_INSET = 16;
// How close a dropped dock must be to an edge, or to center, to dock there.
export const SNAP_DISTANCE = 48;
// The least room kept between the dock and the viewport edge when the viewport is too small.
const EDGE_ROOM = 8;

/** Docked in the bottom-right corner, which page content rarely uses. */
export const DEFAULT_DOCK_POSITION: DockPosition = {
  x: { edge: 'right', offset: DOCK_INSET },
  y: { edge: 'bottom', offset: DOCK_INSET },
};

/**
 * Describes a dock box by its nearest edges. Within `snap` of an edge, it docks to that edge;
 * within `snap` of horizontal center, it centers; docked to a side within `snap` of vertical
 * center, it sits midway up that side. Elsewhere it keeps its exact offsets. That gives eight
 * docking spots: the corners and the middle of each edge.
 */
export function toDockPosition(box: Box, viewport: Size, snap = SNAP_DISTANCE): DockPosition {
  const right = viewport.width - box.left - box.width;
  const bottom = viewport.height - box.top - box.height;
  const fromCenter = box.left + box.width / 2 - viewport.width / 2;
  const fromMiddle = box.top + box.height / 2 - viewport.height / 2;
  const dock = (offset: number) => (offset <= snap ? DOCK_INSET : Math.round(offset));

  let x: DockPosition['x'] = { edge: 'center', offset: 0 };
  if (Math.abs(fromCenter) >= snap) {
    x =
      box.left <= right
        ? { edge: 'left', offset: dock(box.left) }
        : { edge: 'right', offset: dock(right) };
  }
  const onSide = x.edge !== 'center' && x.offset === DOCK_INSET;
  let y: DockPosition['y'] = { edge: 'middle', offset: 0 };
  if (!onSide || Math.abs(fromMiddle) >= snap) {
    y =
      box.top <= bottom
        ? { edge: 'top', offset: dock(box.top) }
        : { edge: 'bottom', offset: dock(bottom) };
  }
  return { x, y };
}

export function isDefaultDockPosition({ x, y }: DockPosition): boolean {
  const { x: defaultX, y: defaultY } = DEFAULT_DOCK_POSITION;
  return (
    x.edge === defaultX.edge &&
    x.offset === defaultX.offset &&
    y.edge === defaultY.edge &&
    y.offset === defaultY.offset
  );
}

// An offset that leaves room for the dock, or the least room when the viewport is too small.
const fit = (offset: number, room: number) =>
  Math.min(offset, Math.max(EDGE_ROOM, room - EDGE_ROOM));

/** Above host chrome, and never wider than the viewport. */
export const dockLayerStyle: CSSProperties = { zIndex: 9999, maxWidth: 'calc(100vw - 32px)' };

/**
 * The dock's fixed placement. Offsets that would push it past the opposite edge of a small
 * viewport shrink for display only, so it returns to its spot when the viewport grows again.
 */
export function dockPositionStyle(
  { x, y }: DockPosition,
  dock: Size,
  viewport: Size,
): CSSProperties {
  return {
    ...dockLayerStyle,
    ...(x.edge === 'center'
      ? { left: '50%', transform: 'translateX(-50%)' }
      : { [x.edge]: fit(x.offset, viewport.width - dock.width) }),
    ...(y.edge === 'middle'
      ? { top: '50%', transform: 'translateY(-50%)' }
      : { [y.edge]: fit(y.offset, viewport.height - dock.height) }),
  };
}

/**
 * Docked to the left or right edge partway up it, not in a corner. The dock then stands
 * vertically, so it covers less of the page beside it.
 */
export function isSideDocked({ x, y }: DockPosition): boolean {
  return x.edge !== 'center' && x.offset === DOCK_INSET && y.offset !== DOCK_INSET;
}

type PopoverPlacement = {
  side: 'top' | 'bottom' | 'left' | 'right';
  align: 'start' | 'center' | 'end';
};
const horizontalAligns = { left: 'start', center: 'center', right: 'end' } as const;
const verticalAligns = { top: 'start', middle: 'center', bottom: 'end' } as const;

/**
 * Opens panels toward the middle of the viewport, lined up with the dock: beside a side-docked
 * dock, aligned with its vertical edge; otherwise above or below it, aligned with its horizontal
 * edge.
 */
export function popoverPlacement(position: DockPosition): PopoverPlacement {
  const { x, y } = position;
  if (isSideDocked(position)) {
    return { side: x.edge === 'right' ? 'left' : 'right', align: verticalAligns[y.edge] };
  }
  return { side: y.edge === 'top' ? 'bottom' : 'top', align: horizontalAligns[x.edge] };
}
