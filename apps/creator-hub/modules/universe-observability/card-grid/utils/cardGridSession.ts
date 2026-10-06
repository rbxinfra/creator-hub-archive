/**
 * A drag in progress on a card grid, as pure data.
 *
 * A session holds the layout the drag started from and the layout it would leave behind if it were
 * let go now. The grid draws that preview for as long as the drag lasts, so a reader sees the swap
 * or the new widths before committing to them, and a drop commits exactly what they saw.
 */

import {
  getCardGridSlots,
  moveCardGridCard,
  setCardGridColumnSpan,
  type CardGridColumnSpan,
  type CardGridDropSide,
  type CardGridLayout,
  type CardGridSlot,
} from './cardGridLayout';
import {
  getCardGridResizeColumnSpan,
  stepCardGridColumnSpan,
  type CardGridMetrics,
  type CardGridResizeSide,
} from './cardGridResize';

/** The card a carried card would be dropped on, and which side of it the carried card would take. */
export type CardGridMoveTarget = {
  readonly cardId: string;
  /** Only matters for a card that has its row to itself, which the carried card joins. */
  readonly side: CardGridDropSide;
};

export type CardGridMoveSession = {
  readonly kind: 'move';
  readonly activeId: string;
  /** Where the carried card would be dropped, or null to leave every card where it is. */
  readonly target: CardGridMoveTarget | null;
  readonly committed: CardGridLayout;
  readonly preview: CardGridLayout;
};

export type CardGridResizeSession = {
  readonly kind: 'resize';
  readonly activeId: string;
  readonly side: CardGridResizeSide;
  /** The card's width when the drag began, which the pointer's travel is measured from. */
  readonly startColumnSpan: CardGridColumnSpan;
  /** The width a drop would commit. */
  readonly columnSpan: CardGridColumnSpan;
  /** The grid as measured when a pointer drag began. A keyboard resize steps instead, so has none. */
  readonly metrics: CardGridMetrics | null;
  /** How far the dragged edge has travelled, in pixels. */
  readonly deltaX: number;
  readonly committed: CardGridLayout;
  readonly preview: CardGridLayout;
};

export type CardGridSession = CardGridMoveSession | CardGridResizeSession;

/** A rectangle measured relative to the grid's own top-left corner. */
export type CardGridRect = {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
};

export type CardGridCardRect = {
  readonly id: string;
  readonly rect: CardGridRect;
};

export type CardGridPoint = {
  readonly x: number;
  readonly y: number;
};

export type CardGridDirection = 'left' | 'right' | 'up' | 'down';

export const beginCardGridMove = (
  committed: CardGridLayout,
  activeId: string,
): CardGridMoveSession => ({
  kind: 'move',
  activeId,
  target: null,
  committed,
  preview: committed,
});

/** Aims the carried card at `target`, previewing the drop. */
export const moveCardGridSessionOver = (
  session: CardGridMoveSession,
  target: CardGridMoveTarget | null,
): CardGridMoveSession => {
  const targetSlot = target
    ? getCardGridSlots(session.committed).find(({ id }) => id === target.cardId)
    : undefined;
  // Over its own slot, the carried card has nowhere new to go. A card that shares its row is traded
  // places with whichever side the pointer is on, so the side is only kept where it matters.
  const nextTarget =
    target && targetSlot && target.cardId !== session.activeId
      ? { cardId: target.cardId, side: targetSlot.rowCardCount === 1 ? target.side : 'after' }
      : null;
  if (nextTarget?.cardId === session.target?.cardId && nextTarget?.side === session.target?.side) {
    return session;
  }
  return {
    ...session,
    target: nextTarget,
    preview: nextTarget
      ? moveCardGridCard(session.committed, session.activeId, nextTarget.cardId, nextTarget.side)
      : session.committed,
  };
};

const getNeighborSlot = (
  slots: readonly CardGridSlot[],
  from: CardGridSlot,
  direction: CardGridDirection,
  isRowViewport: boolean,
): CardGridSlot | undefined => {
  // Sideways, and on a narrow viewport where cards stack in one column, arrows walk reading order.
  if (direction === 'left' || direction === 'right' || !isRowViewport) {
    const position = from.position + (direction === 'left' || direction === 'up' ? -1 : 1);
    return position >= 0 && position < slots.length ? slots[position] : undefined;
  }
  const rowSlots = slots.filter(
    ({ rowIndex }) => rowIndex === from.rowIndex + (direction === 'up' ? -1 : 1),
  );
  return rowSlots.at(Math.min(from.slotIndex, rowSlots.length - 1));
};

/**
 * Moves the target to the neighboring card in `direction` — the keyboard analog of pointing at a
 * card. A card the carried one would join takes it on its right. A step off the grid goes nowhere.
 */
export const stepCardGridMove = (
  session: CardGridMoveSession,
  direction: CardGridDirection,
  isRowViewport: boolean,
): CardGridMoveSession => {
  const slots = getCardGridSlots(session.committed);
  const from = slots.find(({ id }) => id === (session.target?.cardId ?? session.activeId));
  const neighbor = from ? getNeighborSlot(slots, from, direction, isRowViewport) : undefined;
  return neighbor
    ? moveCardGridSessionOver(session, { cardId: neighbor.id, side: 'after' })
    : session;
};

/** Starts resizing a visible card, or returns null for a card the layout does not show. */
export const beginCardGridResize = (
  committed: CardGridLayout,
  activeId: string,
  side: CardGridResizeSide,
  metrics: CardGridMetrics | null,
): CardGridResizeSession | null => {
  const slot = getCardGridSlots(committed).find(({ id }) => id === activeId);
  if (!slot) {
    return null;
  }
  return {
    kind: 'resize',
    activeId,
    side,
    startColumnSpan: slot.columnSpan,
    columnSpan: slot.columnSpan,
    metrics,
    deltaX: 0,
    committed,
    preview: committed,
  };
};

const withColumnSpan = (
  session: CardGridResizeSession,
  columnSpan: CardGridColumnSpan,
): CardGridResizeSession =>
  columnSpan === session.columnSpan
    ? session
    : {
        ...session,
        columnSpan,
        // The rest of the row, and any card pulled up or moved down, follows the edge in the preview.
        preview: setCardGridColumnSpan(session.committed, session.activeId, columnSpan),
      };

/** Follows the dragged edge to `deltaX` pixels from where it started. */
export const resizeCardGridSessionTo = (
  session: CardGridResizeSession,
  deltaX: number,
): CardGridResizeSession => {
  if (!session.metrics || deltaX === session.deltaX) {
    return session;
  }
  const columnSpan = getCardGridResizeColumnSpan(
    session.metrics,
    session.startColumnSpan,
    session.side,
    deltaX,
  );
  return { ...withColumnSpan(session, columnSpan), deltaX };
};

/** Steps the resized card to the next width in `direction`, as arrow keys do. */
export const stepCardGridResize = (
  session: CardGridResizeSession,
  direction: -1 | 1,
): CardGridResizeSession =>
  withColumnSpan(session, stepCardGridColumnSpan(session.columnSpan, session.side, direction));

/**
 * The layout a drop commits, or null when it would change nothing — a canceled drag included, and a
 * resize a card cannot make, such as shrinking the only card on the last row.
 */
export const getCardGridDropLayout = (
  session: CardGridSession,
  isCanceled: boolean,
): CardGridLayout | null =>
  isCanceled || session.preview === session.committed ? null : session.preview;

const containsPoint = (rect: CardGridRect, { x, y }: CardGridPoint): boolean =>
  x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;

/**
 * Where a pointer is aiming, from where the cards sat when the drag began. Measuring against that
 * fixed geometry rather than the live preview keeps the target from moving under the pointer as
 * cards rearrange. Which half of a card the pointer is over decides the side the carried card takes.
 *
 * A pointer in a gap between cards keeps its current target, so crossing a gutter does not flicker
 * the preview back and forth; one that leaves the cards altogether aims at nothing.
 */
export const getCardGridMoveTarget = (
  cardRects: readonly CardGridCardRect[],
  point: CardGridPoint,
  currentTarget: CardGridMoveTarget | null,
): CardGridMoveTarget | null => {
  const hit = cardRects.find(({ rect }) => containsPoint(rect, point));
  if (hit) {
    return {
      cardId: hit.id,
      side: point.x < (hit.rect.left + hit.rect.right) / 2 ? 'before' : 'after',
    };
  }
  const bounds = cardRects.reduce<CardGridRect | null>(
    (union, { rect }) =>
      union
        ? {
            left: Math.min(union.left, rect.left),
            top: Math.min(union.top, rect.top),
            right: Math.max(union.right, rect.right),
            bottom: Math.max(union.bottom, rect.bottom),
          }
        : rect,
    null,
  );
  return bounds && containsPoint(bounds, point) ? currentTarget : null;
};

const ARROW_DIRECTIONS: Readonly<Partial<Record<string, CardGridDirection>>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

/** The direction an arrow key points, or null for any other key. */
export const getCardGridDirection = (key: string): CardGridDirection | null =>
  ARROW_DIRECTIONS[key] ?? null;

/** Left and right arrows move a resized card's edge the way they point; up and down do nothing. */
export const getCardGridResizeDirection = (key: string): -1 | 1 | null => {
  if (key === 'ArrowLeft') {
    return -1;
  }
  return key === 'ArrowRight' ? 1 : null;
};
