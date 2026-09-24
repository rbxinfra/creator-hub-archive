/**
 * The layout model behind a grid of cards, one or two to a row.
 *
 * A row always fills its whole width. A card alone in a row spans all of it; a row of two is split
 * a third and two thirds, half and half, or two thirds and a third. A dragged card keeps its width,
 * capped at two thirds to share a row, and its new partner fills the rest. A card displaced to a
 * different row fills the dragged card's old slot, so nothing leaves a gap in the grid.
 *
 * Rows are groups rather than a count: every operation changes only the rows it touches, so a card
 * moving, resizing, or being switched off never re-pairs the cards further down the page.
 *
 * Everything here is pure — no React, no DOM, no dnd-kit — and card ids are plain strings, so the
 * grid knows nothing about what its cards draw. Every operation hands back the layout it was given
 * when it changes nothing, which is how a drag tells a real change from a no-op.
 */

/** Sixths, so both halves and thirds land on whole columns. */
export const CARD_GRID_COLUMN_COUNT = 6;

/**
 * One content height for every card, charts and tables alike, so a row's two cards end level
 * however the row is split. Cards taller than their content is worth are still preferable to a
 * ragged row of card bottoms.
 */
export const CARD_GRID_CARD_CONTENT_HEIGHT_PX = 320;

export const CardGridRowSplit = {
  /** One card across the whole row. */
  Full: 'full',
  /** Half and half. */
  Even: 'even',
  /** A third, then two thirds. */
  NarrowWide: 'narrow-wide',
  /** Two thirds, then a third. */
  WideNarrow: 'wide-narrow',
} as const;

export type CardGridRowSplit = (typeof CardGridRowSplit)[keyof typeof CardGridRowSplit];

/** How a row of two divides its width. */
export type CardGridPairSplit = Exclude<CardGridRowSplit, typeof CardGridRowSplit.Full>;

/** Columns out of `CARD_GRID_COLUMN_COUNT`: a third, a half, two thirds, or the whole row. */
export type CardGridColumnSpan = 2 | 3 | 4 | 6;

/** The widths a card can take, narrowest first. */
export const CARD_GRID_COLUMN_SPANS: readonly CardGridColumnSpan[] = [2, 3, 4, 6];

export const CARD_GRID_FULL_COLUMN_SPAN: CardGridColumnSpan = 6;

/** The widest a card can be while leaving room for a partner. */
const MAX_PAIR_COLUMN_SPAN: CardGridColumnSpan = 4;

/** How a row of two starts out split, before a reader resizes it. */
export const DEFAULT_CARD_GRID_PAIR_SPLIT: CardGridPairSplit = CardGridRowSplit.Even;

const PAIR_SPLIT_COLUMN_SPANS: Record<
  CardGridPairSplit,
  readonly [CardGridColumnSpan, CardGridColumnSpan]
> = {
  [CardGridRowSplit.Even]: [3, 3],
  [CardGridRowSplit.NarrowWide]: [2, 4],
  [CardGridRowSplit.WideNarrow]: [4, 2],
};

const PAIR_SPLITS: readonly CardGridPairSplit[] = [
  CardGridRowSplit.Even,
  CardGridRowSplit.NarrowWide,
  CardGridRowSplit.WideNarrow,
];

export type CardGridLayout<TId extends string = string> = {
  /** Every card in reading order, hidden ones included so they come back where they were. */
  readonly orderedCardIds: readonly TId[];
  readonly enabledCardIds: readonly TId[];
  /** One split per row of visible cards, which also says whether the row holds one card or two. */
  readonly rowSplits: readonly CardGridRowSplit[];
};

/**
 * A layout as it arrives from somewhere that cannot vouch for it, such as one saved by an older
 * version of the page. Which names mean anything is `normalizeCardGridLayout`'s business, so a saved
 * layout that mentions a card or a split the page no longer has still keeps everything it shares.
 */
export type CardGridLayoutInput = {
  readonly orderedCardIds: readonly string[];
  readonly enabledCardIds: readonly string[];
  readonly rowSplits: readonly string[];
};

/** What the layout needs to know about each card type a page can show. */
export type CardGridCatalogEntry<TId extends string = string> = {
  readonly id: TId;
  /** Whether a reader who has never edited their sources sees this card. */
  readonly defaultEnabled: boolean;
};

/** A row of visible cards: one card across the whole row, or two sharing it. */
export type CardGridRow<TId extends string = string> =
  | { readonly split: typeof CardGridRowSplit.Full; readonly cardIds: readonly [TId] }
  | { readonly split: CardGridPairSplit; readonly cardIds: readonly [TId, TId] };

/** A visible card, with the row, slot, and columns it occupies. */
export type CardGridSlot<TId extends string = string> = {
  readonly id: TId;
  /** Index among the visible cards, which is also reading order. */
  readonly position: number;
  readonly rowIndex: number;
  /** Which of its row's slots the card fills. */
  readonly slotIndex: number;
  /** How many cards share the row: one across the whole row, or two. */
  readonly rowCardCount: number;
  readonly isLastRow: boolean;
  readonly columnSpan: CardGridColumnSpan;
  /** First grid column the card occupies, counted from 1 as CSS grid lines are. */
  readonly startColumn: number;
};

/** Where a card dropped on one that has its row to itself goes: before it or after it. */
export type CardGridDropSide = 'before' | 'after';

const isPairSplit = (value: unknown): value is CardGridPairSplit =>
  PAIR_SPLITS.some((pairSplit) => pairSplit === value);

export const isCardGridRowSplit = (value: unknown): value is CardGridRowSplit =>
  value === CardGridRowSplit.Full || isPairSplit(value);

export const getCardGridColumnSpan = (
  rowSplit: CardGridRowSplit,
  slotIndex: number,
): CardGridColumnSpan =>
  rowSplit === CardGridRowSplit.Full
    ? CARD_GRID_FULL_COLUMN_SPAN
    : PAIR_SPLIT_COLUMN_SPANS[rowSplit][slotIndex === 0 ? 0 : 1];

/**
 * The split that gives the slot at `slotIndex` of a row of two a width of `columnSpan`, for turning
 * a reader's pick of one card's width into a split for its whole row.
 */
export const getCardGridPairSplitForColumnSpan = (
  slotIndex: number,
  columnSpan: CardGridColumnSpan,
): CardGridPairSplit =>
  PAIR_SPLITS.find((pairSplit) => getCardGridColumnSpan(pairSplit, slotIndex) === columnSpan) ??
  DEFAULT_CARD_GRID_PAIR_SPLIT;

const fullRow = <TId extends string>(cardId: TId): CardGridRow<TId> => ({
  split: CardGridRowSplit.Full,
  cardIds: [cardId],
});

const getVisibleCardIds = <TId extends string>(layout: CardGridLayout<TId>): TId[] => {
  const enabledCardIds = new Set(layout.enabledCardIds);
  return layout.orderedCardIds.filter((cardId) => enabledCardIds.has(cardId));
};

/**
 * The visible cards grouped into rows. A row saved as full takes one card and any other row takes
 * two, except that a card left without a partner always takes a row to itself.
 */
export const getCardGridRows = <TId extends string>(
  layout: CardGridLayout<TId>,
): CardGridRow<TId>[] => {
  const cardIds = getVisibleCardIds(layout);
  const rows: CardGridRow<TId>[] = [];
  let index = 0;
  while (index < cardIds.length) {
    const savedSplit = layout.rowSplits[rows.length];
    const hasPartner = index + 1 < cardIds.length;
    if (!hasPartner || savedSplit === CardGridRowSplit.Full) {
      rows.push(fullRow(cardIds[index]));
      index += 1;
    } else {
      rows.push({
        split: isPairSplit(savedSplit) ? savedSplit : DEFAULT_CARD_GRID_PAIR_SPLIT,
        cardIds: [cardIds[index], cardIds[index + 1]],
      });
      index += 2;
    }
  }
  return rows;
};

export const getCardGridSlots = <TId extends string>(
  layout: CardGridLayout<TId>,
): CardGridSlot<TId>[] => {
  const rows = getCardGridRows(layout);
  return rows
    .flatMap((row, rowIndex) =>
      row.cardIds.map((id, slotIndex) => ({
        id,
        rowIndex,
        slotIndex,
        rowCardCount: row.cardIds.length,
        isLastRow: rowIndex === rows.length - 1,
        columnSpan: getCardGridColumnSpan(row.split, slotIndex),
        startColumn: slotIndex === 0 ? 1 : 1 + getCardGridColumnSpan(row.split, 0),
      })),
    )
    .map((slot, position) => ({ ...slot, position }));
};

/**
 * Writes rows back as a layout. A hidden card stays right after the visible card it followed, so
 * switching it back on returns it where it was.
 */
const fromRows = <TId extends string>(
  layout: CardGridLayout<TId>,
  rows: readonly CardGridRow<TId>[],
  enabledCardIds: readonly TId[] = layout.enabledCardIds,
): CardGridLayout<TId> => {
  const visibleCardIds = rows.flatMap(({ cardIds }) => cardIds);
  const visible = new Set<TId>(visibleCardIds);
  const hiddenCardIdsAfter = new Map<TId | null, TId[]>();
  let previousVisibleId: TId | null = null;
  for (const cardId of layout.orderedCardIds) {
    if (visible.has(cardId)) {
      previousVisibleId = cardId;
      continue;
    }
    hiddenCardIdsAfter.set(previousVisibleId, [
      ...(hiddenCardIdsAfter.get(previousVisibleId) ?? []),
      cardId,
    ]);
  }
  return {
    orderedCardIds: [
      ...(hiddenCardIdsAfter.get(null) ?? []),
      ...visibleCardIds.flatMap((cardId) => [cardId, ...(hiddenCardIdsAfter.get(cardId) ?? [])]),
    ],
    enabledCardIds,
    rowSplits: rows.map(({ split }) => split),
  };
};

/** Takes a card out of its row. A partner it leaves behind has the row to itself. */
const withoutCard = <TId extends string>(
  rows: readonly CardGridRow<TId>[],
  cardId: TId,
): CardGridRow<TId>[] =>
  rows.flatMap((row) => {
    if (!row.cardIds.includes(cardId)) {
      return [row];
    }
    if (row.split === CardGridRowSplit.Full) {
      return [];
    }
    const [first, second] = row.cardIds;
    return [fullRow(first === cardId ? second : first)];
  });

export const getDefaultCardGridLayout = <TId extends string>(
  catalog: readonly CardGridCatalogEntry<TId>[],
): CardGridLayout<TId> => {
  const layout: CardGridLayout<TId> = {
    orderedCardIds: catalog.map(({ id }) => id),
    enabledCardIds: catalog.filter(({ defaultEnabled }) => defaultEnabled).map(({ id }) => id),
    rowSplits: [],
  };
  return { ...layout, rowSplits: getCardGridRows(layout).map(({ split }) => split) };
};

/**
 * Reconciles a layout from anywhere with the cards a page can actually show: names it does not know
 * are dropped, cards it has never heard of are added, and it ends up with one valid split per row.
 */
export const normalizeCardGridLayout = <TId extends string>(
  layout: CardGridLayoutInput,
  catalog: readonly CardGridCatalogEntry<TId>[],
): CardGridLayout<TId> => {
  const catalogById = new Map<string, CardGridCatalogEntry<TId>>(
    catalog.map((entry) => [entry.id, entry]),
  );
  const getCatalogCardIds = (cardIds: readonly string[]): TId[] =>
    cardIds.flatMap((cardId, index) => {
      const entry = catalogById.get(cardId);
      return entry && cardIds.indexOf(cardId) === index ? [entry.id] : [];
    });

  const orderedCardIds = getCatalogCardIds(layout.orderedCardIds);
  const enabledCardIds = getCatalogCardIds(layout.enabledCardIds);
  for (const { defaultEnabled, id } of catalog) {
    if (orderedCardIds.includes(id)) {
      continue;
    }
    // A layout written before this card existed has not turned it down — nobody had the chance —
    // so a card added to the catalog reaches readers who already have a layout saved.
    orderedCardIds.push(id);
    if (defaultEnabled) {
      enabledCardIds.push(id);
    }
  }

  const rows = getCardGridRows({
    orderedCardIds,
    enabledCardIds,
    rowSplits: layout.rowSplits.map((rowSplit) =>
      isCardGridRowSplit(rowSplit) ? rowSplit : DEFAULT_CARD_GRID_PAIR_SPLIT,
    ),
  });
  return { orderedCardIds, enabledCardIds, rowSplits: rows.map(({ split }) => split) };
};

/**
 * Trades two cards' places. Widths stay with the slots, so the two cards trade widths as well —
 * every row keeps its split, and nothing outside the pair moves.
 */
export const swapCardGridCards = <TId extends string>(
  layout: CardGridLayout<TId>,
  firstId: TId,
  secondId: TId,
): CardGridLayout<TId> => {
  const firstIndex = layout.orderedCardIds.indexOf(firstId);
  const secondIndex = layout.orderedCardIds.indexOf(secondId);
  if (firstIndex < 0 || secondIndex < 0 || firstIndex === secondIndex) {
    return layout;
  }

  const orderedCardIds = [...layout.orderedCardIds];
  orderedCardIds[firstIndex] = secondId;
  orderedCardIds[secondIndex] = firstId;
  return { ...layout, orderedCardIds };
};

/**
 * Drops one visible card on another, keeping the dragged card's width up to two thirds. A card
 * that shares its row trades places with the dragged card, filling its old slot on a different row;
 * the dragged card's new partner takes the remaining width. A card alone in its row makes room on
 * `side` instead, and any partner the dragged card leaves behind takes its whole row.
 */
export const moveCardGridCard = <TId extends string>(
  layout: CardGridLayout<TId>,
  cardId: TId,
  targetId: TId,
  side: CardGridDropSide,
): CardGridLayout<TId> => {
  const rows = getCardGridRows(layout);
  const targetRow = rows.find(({ cardIds }) => cardIds.includes(targetId));
  const sourceRow = rows.find(({ cardIds }) => cardIds.includes(cardId));
  if (cardId === targetId || !targetRow || !sourceRow) {
    return layout;
  }
  const sourceColumnSpan = getCardGridColumnSpan(
    sourceRow.split,
    sourceRow.cardIds.indexOf(cardId),
  );
  const columnSpan =
    sourceColumnSpan === CARD_GRID_FULL_COLUMN_SPAN ? MAX_PAIR_COLUMN_SPAN : sourceColumnSpan;
  if (targetRow.split !== CardGridRowSplit.Full) {
    const swapped = swapCardGridCards(layout, cardId, targetId);
    const split = getCardGridPairSplitForColumnSpan(
      targetRow.cardIds.indexOf(targetId),
      columnSpan,
    );
    // Only the destination split changes; a displaced card in another row fills the old slot.
    // Reuse the rows already read above instead of rebuilding the layout through a resize.
    return split === targetRow.split
      ? swapped
      : { ...swapped, rowSplits: rows.map((row) => (row === targetRow ? split : row.split)) };
  }

  const joinedRow: CardGridRow<TId> = {
    split: getCardGridPairSplitForColumnSpan(side === 'before' ? 0 : 1, columnSpan),
    cardIds: side === 'before' ? [cardId, targetId] : [targetId, cardId],
  };
  return fromRows(
    layout,
    withoutCard(rows, cardId).map((row) => (row.cardIds.includes(targetId) ? joinedRow : row)),
  );
};

/**
 * Widens or narrows one visible card to `columnSpan`.
 *
 * In a row of two, the partner takes the rest of the row — unless the card takes the whole row, in
 * which case the partner moves to a row of its own just below. A card that has its row to itself and
 * gives some of it up pulls the first card of the next row up to fill the rest; on the last row
 * there is no card to pull up, so a card alone there keeps the whole row.
 */
export const setCardGridColumnSpan = <TId extends string>(
  layout: CardGridLayout<TId>,
  cardId: TId,
  columnSpan: CardGridColumnSpan,
): CardGridLayout<TId> => {
  const rows = getCardGridRows(layout);
  const rowIndex = rows.findIndex(({ cardIds }) => cardIds.includes(cardId));
  if (rowIndex < 0) {
    return layout;
  }
  const row = rows[rowIndex];
  const nextRows = [...rows];

  if (row.split === CardGridRowSplit.Full) {
    const nextRow = rows.at(rowIndex + 1);
    if (columnSpan === CARD_GRID_FULL_COLUMN_SPAN || !nextRow) {
      return layout;
    }
    nextRows.splice(
      rowIndex,
      2,
      {
        split: getCardGridPairSplitForColumnSpan(0, columnSpan),
        cardIds: [cardId, nextRow.cardIds[0]],
      },
      ...(nextRow.split === CardGridRowSplit.Full ? [] : [fullRow(nextRow.cardIds[1])]),
    );
    return fromRows(layout, nextRows);
  }

  const slotIndex = row.cardIds.indexOf(cardId);
  if (columnSpan === CARD_GRID_FULL_COLUMN_SPAN) {
    nextRows.splice(rowIndex, 1, fullRow(cardId), fullRow(row.cardIds[slotIndex === 0 ? 1 : 0]));
    return fromRows(layout, nextRows);
  }
  const split = getCardGridPairSplitForColumnSpan(slotIndex, columnSpan);
  if (split === row.split) {
    return layout;
  }
  nextRows[rowIndex] = { split, cardIds: row.cardIds };
  return fromRows(layout, nextRows);
};

/**
 * Shows or hides one card. A partner a hidden card leaves behind has its row to itself. A card
 * switched back on returns beside the card it followed, sharing that card's row if it has the row
 * to itself, and otherwise taking a row of its own.
 */
export const setCardGridCardEnabled = <TId extends string>(
  layout: CardGridLayout<TId>,
  cardId: TId,
  isEnabled: boolean,
): CardGridLayout<TId> => {
  if (
    !layout.orderedCardIds.includes(cardId) ||
    layout.enabledCardIds.includes(cardId) === isEnabled
  ) {
    return layout;
  }
  const rows = getCardGridRows(layout);
  if (!isEnabled) {
    return fromRows(
      layout,
      withoutCard(rows, cardId),
      layout.enabledCardIds.filter((enabledCardId) => enabledCardId !== cardId),
    );
  }

  const enabled = new Set(layout.enabledCardIds);
  const orderIndex = layout.orderedCardIds.indexOf(cardId);
  const findRowIndex = (neighborId: TId | undefined): number =>
    neighborId === undefined ? -1 : rows.findIndex(({ cardIds }) => cardIds.includes(neighborId));
  const previousRowIndex = findRowIndex(
    layout.orderedCardIds.slice(0, orderIndex).findLast((otherId) => enabled.has(otherId)),
  );
  const nextRowIndex = findRowIndex(
    layout.orderedCardIds.slice(orderIndex + 1).find((otherId) => enabled.has(otherId)),
  );
  const previousRow = previousRowIndex >= 0 ? rows[previousRowIndex] : undefined;
  const nextRow = nextRowIndex >= 0 ? rows[nextRowIndex] : undefined;

  const nextRows = [...rows];
  if (previousRow?.split === CardGridRowSplit.Full) {
    nextRows[previousRowIndex] = {
      split: DEFAULT_CARD_GRID_PAIR_SPLIT,
      cardIds: [previousRow.cardIds[0], cardId],
    };
  } else if (nextRow?.split === CardGridRowSplit.Full) {
    nextRows[nextRowIndex] = {
      split: DEFAULT_CARD_GRID_PAIR_SPLIT,
      cardIds: [cardId, nextRow.cardIds[0]],
    };
  } else {
    nextRows.splice(previousRowIndex + 1, 0, fullRow(cardId));
  }
  return fromRows(layout, nextRows, [...layout.enabledCardIds, cardId]);
};
