import type { CSSProperties } from 'react';
import type { CardGridSlot } from './cardGridLayout';

const FIRST_GRID_LINE = 1;

/**
 * Where a slot sits on the grid. Everything the grid draws is placed explicitly rather than left to
 * auto-placement, so a drag preview can rearrange cards on screen without React moving their
 * elements around mid-drag, and anything else drawn in a slot lines up with the cards exactly.
 */
export const getCardGridPlacement = (slot: CardGridSlot, isRowViewport: boolean): CSSProperties =>
  isRowViewport
    ? {
        gridRow: slot.rowIndex + FIRST_GRID_LINE,
        gridColumn: `${slot.startColumn} / span ${slot.columnSpan}`,
      }
    : { gridRow: slot.position + FIRST_GRID_LINE, gridColumn: '1 / -1' };
