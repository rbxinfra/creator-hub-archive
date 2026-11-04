/**
 * Turning a drag of a card's inner edge into one of the three widths a card may take.
 *
 * A card only moves the edge it shares with its row partner — a row's outer edges are the grid's —
 * and it lands on the nearest of the three widths in `cardGridLayout`, so no drag can invent a
 * width or leave a gap.
 */

import {
  CARD_GRID_COLUMN_COUNT,
  CARD_GRID_COLUMN_SPANS,
  type CardGridColumnSpan,
  type CardGridSlot,
} from './cardGridLayout';

export type CardGridResizeSide = 'left' | 'right';

/** The grid a resize is measured against, read off the DOM once when a drag begins. */
export type CardGridMetrics = {
  readonly gridWidthPx: number;
  readonly columnGapPx: number;
};

const NARROWEST_COLUMN_SPAN = CARD_GRID_COLUMN_SPANS[0];
const WIDEST_COLUMN_SPAN = CARD_GRID_COLUMN_SPANS[CARD_GRID_COLUMN_SPANS.length - 1];

// Only a row's inner edge can move — a row's outer edges are the grid's. A card alone in its row
// gives up space from its right edge, which is where the card pulled up beside it lands.
const LEADING_SLOT_HANDLES: readonly CardGridResizeSide[] = ['right'];
const TRAILING_SLOT_HANDLES: readonly CardGridResizeSide[] = ['left'];
const NO_HANDLES: readonly CardGridResizeSide[] = [];

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/**
 * The handles a card shows. Cards stack in a single column on narrow viewports, where there are no
 * rows to resize within. A card alone on the last row has no card to pull up beside it, so it keeps
 * the whole row and shows no handle.
 */
export const getCardGridResizeHandles = (
  {
    isLastRow,
    rowCardCount,
    slotIndex,
  }: Pick<CardGridSlot, 'isLastRow' | 'rowCardCount' | 'slotIndex'>,
  isRowViewport: boolean,
): readonly CardGridResizeSide[] => {
  if (!isRowViewport || (rowCardCount === 1 && isLastRow)) {
    return NO_HANDLES;
  }
  return slotIndex === 0 ? LEADING_SLOT_HANDLES : TRAILING_SLOT_HANDLES;
};

/** What a card of `columnSpan` columns measures in the grid it is laid out in. */
export const getCardGridCardWidthPx = (
  { columnGapPx, gridWidthPx }: CardGridMetrics,
  columnSpan: CardGridColumnSpan,
): number => {
  const columnWidthPx =
    (gridWidthPx - columnGapPx * (CARD_GRID_COLUMN_COUNT - 1)) / CARD_GRID_COLUMN_COUNT;
  return columnSpan * columnWidthPx + columnGapPx * (columnSpan - 1);
};

/**
 * The width a card is drawn at mid-drag: the dragged edge follows the pointer, stopping at the
 * narrowest and widest widths so the card never reads as a size it cannot be dropped at.
 */
export const getCardGridResizeWidthPx = (
  metrics: CardGridMetrics,
  columnSpan: CardGridColumnSpan,
  side: CardGridResizeSide,
  deltaX: number,
): number => {
  // Dragging the left edge leftwards widens the card, so a leftward drag counts as growth there.
  const signedDeltaX = side === 'right' ? deltaX : -deltaX;
  return clamp(
    getCardGridCardWidthPx(metrics, columnSpan) + signedDeltaX,
    getCardGridCardWidthPx(metrics, NARROWEST_COLUMN_SPAN),
    getCardGridCardWidthPx(metrics, WIDEST_COLUMN_SPAN),
  );
};

/** The width a drag commits to: whichever of the three is closest to where the edge was let go. */
export const getCardGridResizeColumnSpan = (
  metrics: CardGridMetrics,
  columnSpan: CardGridColumnSpan,
  side: CardGridResizeSide,
  deltaX: number,
): CardGridColumnSpan => {
  const widthPx = getCardGridResizeWidthPx(metrics, columnSpan, side, deltaX);
  const getDistancePx = (candidate: CardGridColumnSpan) =>
    Math.abs(getCardGridCardWidthPx(metrics, candidate) - widthPx);
  return CARD_GRID_COLUMN_SPANS.reduce((nearest, candidate) =>
    getDistancePx(candidate) < getDistancePx(nearest) ? candidate : nearest,
  );
};

/**
 * The next width a keyboard resize steps to. The edge moves the way the arrow points, so a right
 * edge grows with a rightward step and a left edge with a leftward one.
 */
export const stepCardGridColumnSpan = (
  columnSpan: CardGridColumnSpan,
  side: CardGridResizeSide,
  direction: -1 | 1,
): CardGridColumnSpan => {
  const growth = side === 'right' ? direction : -direction;
  const index = clamp(
    CARD_GRID_COLUMN_SPANS.indexOf(columnSpan) + growth,
    0,
    CARD_GRID_COLUMN_SPANS.length - 1,
  );
  return CARD_GRID_COLUMN_SPANS[index];
};
