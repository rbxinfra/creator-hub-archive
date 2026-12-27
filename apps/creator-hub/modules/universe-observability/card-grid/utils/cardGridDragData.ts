import type { CardGridResizeSide } from './cardGridResize';

/** What a card grid's draggable is for: carrying a card, or moving one of its edges. */
export type CardGridDragData =
  | { readonly kind: 'move'; readonly cardId: string }
  | { readonly kind: 'resize'; readonly cardId: string; readonly side: CardGridResizeSide };

/**
 * The `data` a card grid hands dnd-kit. The payload sits under its own key so the engine recognizes
 * its own draggables by what they carry, and never mistakes anyone else's for one of them.
 */
export type CardGridDraggableData = {
  readonly cardGrid: CardGridDragData;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** Reads a card grid payload off a dnd-kit draggable's `data`, or null if it carries none. */
export const getCardGridDragData = (data: unknown): CardGridDragData | null => {
  if (!isRecord(data) || !isRecord(data.cardGrid)) {
    return null;
  }
  const { cardId, kind, side } = data.cardGrid;
  if (typeof cardId !== 'string') {
    return null;
  }
  if (kind === 'move') {
    return { kind, cardId };
  }
  if (kind === 'resize' && (side === 'left' || side === 'right')) {
    return { kind, cardId, side };
  }
  return null;
};
