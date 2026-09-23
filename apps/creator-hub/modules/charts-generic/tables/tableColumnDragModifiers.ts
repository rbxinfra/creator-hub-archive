import { Modifier } from '@dnd-kit/abstract';
import type { DragOperation } from '@dnd-kit/abstract';
import { RestrictToHorizontalAxis } from '@dnd-kit/abstract/modifiers';
import { Draggable } from '@dnd-kit/dom';

/** Marks the element a table column drag (header or configurator card) must stay within. */
const TABLE_COLUMN_REORDER_BOUNDARY_ATTRIBUTE = 'data-table-column-reorder-boundary';

// Bounds invert when the item is larger than its boundary; ordering them keeps
// the item movable across the overlap instead of pinning it to one edge.
const clamp = (value: number, bound: number, otherBound: number) =>
  Math.max(Math.min(bound, otherBound), Math.min(Math.max(bound, otherBound), value));

/**
 * Keeps the dragged item inside its nearest reorder boundary. Bounds are read
 * every move so they track scrolling and items resizing mid-drag.
 */
export class RestrictToTableColumnReorderBoundary extends Modifier {
  apply({ shape, source, transform }: DragOperation) {
    if (!(source instanceof Draggable)) {
      return transform;
    }
    const boundary = source.element?.closest(`[${TABLE_COLUMN_REORDER_BOUNDARY_ATTRIBUTE}]`);
    const initialSourceBounds = shape?.initial.boundingRectangle;
    if (!(boundary instanceof HTMLElement) || !initialSourceBounds) {
      return transform;
    }

    const boundaryBounds = boundary.getBoundingClientRect();
    return {
      x: clamp(
        transform.x,
        boundaryBounds.left - initialSourceBounds.left,
        boundaryBounds.right - initialSourceBounds.right,
      ),
      y: clamp(
        transform.y,
        boundaryBounds.top - initialSourceBounds.top,
        boundaryBounds.bottom - initialSourceBounds.bottom,
      ),
    };
  }
}

export const TABLE_COLUMN_SORTABLE_MODIFIERS = [
  RestrictToHorizontalAxis,
  RestrictToTableColumnReorderBoundary,
];
