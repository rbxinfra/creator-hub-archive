import type { CSSProperties, FC, PropsWithChildren, ReactNode } from 'react';
import { memo, useMemo, useSyncExternalStore } from 'react';
import type { Plugins } from '@dnd-kit/abstract';
import type { DragDropManager } from '@dnd-kit/dom';
import { Cursor, PointerActivationConstraints } from '@dnd-kit/dom';
import { DragDropProvider, KeyboardSensor, PointerSensor } from '@dnd-kit/react';
import { ChartCardDragDropProvider, ChartCardPlacementPreview } from '@rbx/analytics-ui';
import useCardGrid from '../hooks/useCardGrid';
import useCardGridItem from '../hooks/useCardGridItem';
import useIsCardGridRowViewport from '../hooks/useIsCardGridRowViewport';
import type { CardGridController } from '../utils/cardGridController';
import { getCardGridSlots, type CardGridLayout } from '../utils/cardGridLayout';
import { getCardGridPlacement } from '../utils/cardGridPlacement';

const POINTER_DRAG_ACTIVATION_DISTANCE_PX = 6;

// The same short distance starts a drag from a finger as from a mouse. Drags only start from the
// card chrome's handles, which take no touch scrolling, so a finger moving off one can only mean a
// drag, and there is no scroll gesture to tell it apart from.
const SENSORS = [
  PointerSensor.configure({
    activationConstraints: [
      new PointerActivationConstraints.Distance({ value: POINTER_DRAG_ACTIVATION_DISTANCE_PX }),
    ],
  }),
  KeyboardSensor,
];

// dnd-kit's cursor plugin shows a grabbing hand for every drag, and it cannot be told a resize from
// a move, so the grid leaves it out and its engine sets the cursor each kind of drag calls for.
const withoutCursorPlugin = (plugins: Plugins<DragDropManager>): Plugins<DragDropManager> =>
  plugins.filter((plugin) => plugin !== Cursor);

type CardGridProps = {
  readonly layout: CardGridLayout;
  readonly onLayoutChange: (layout: CardGridLayout) => void;
  /** Draws a card's content, which is expected to be a chart card from `@rbx/analytics-ui`. */
  readonly renderCard: (cardId: string) => ReactNode;
  readonly label: string;
};

type CardGridItemProps = PropsWithChildren<{
  readonly controller: CardGridController;
  readonly cardId: string;
  readonly isRowViewport: boolean;
}>;

const CardGridItemContent: FC<CardGridItemProps> = ({
  cardId,
  children,
  controller,
  isRowViewport,
}) => {
  const { dragDropOptions, ref, style } = useCardGridItem({ cardId, controller, isRowViewport });

  return (
    <div ref={ref} style={style} className='min-width-0'>
      <ChartCardDragDropProvider value={dragDropOptions}>{children}</ChartCardDragDropProvider>
    </div>
  );
};

// Memoized with content that only changes with the layout, so a drag frame re-renders a card's
// wrapper and chrome at most, never the chart inside it.
const CardGridItem = memo(CardGridItemContent);

type CardGridDropIndicatorsProps = {
  readonly controller: CardGridController;
  readonly isRowViewport: boolean;
};

/**
 * While a card is carried: a dashed outline around the whole grid, which is everywhere the card can
 * be dropped, and a shaded area where it lands if let go now. A drop that would put the card back
 * where it was shows no landing area, so the shading only ever marks a real move.
 */
const CardGridDropIndicators: FC<CardGridDropIndicatorsProps> = ({ controller, isRowViewport }) => {
  const { dropHeightPx, dropSlot, isMoving } = useSyncExternalStore(
    controller.subscribe,
    controller.dropSnapshot,
    controller.dropSnapshot,
  );
  // A card the pointer carries floats out of the grid, which can leave the landing area alone in
  // its row, so the area is given the card's height to hold the row open.
  const dropAreaStyle = useMemo<CSSProperties | undefined>(
    () =>
      dropSlot
        ? { ...getCardGridPlacement(dropSlot, isRowViewport), minHeight: dropHeightPx }
        : undefined,
    [dropHeightPx, dropSlot, isRowViewport],
  );

  if (!isMoving) {
    return null;
  }
  return (
    <>
      <div
        aria-hidden='true'
        data-testid='card-grid-drop-zone'
        className='absolute [inset:calc(var(--size-200)*-1)] pointer-events-none radius-large [border-width:var(--stroke-standard)] [border-style:dashed] stroke-system-emphasis'
      />
      {dropAreaStyle && (
        <ChartCardPlacementPreview data-testid='card-grid-drop-area' style={dropAreaStyle} />
      )}
    </>
  );
};

const CardGridSurface: FC<CardGridProps> = ({ label, layout, onLayoutChange, renderCard }) => {
  const isRowViewport = useIsCardGridRowViewport();
  const { controller, gridRef } = useCardGrid({ isRowViewport, layout, onLayoutChange });
  const cards = useMemo(
    () => getCardGridSlots(layout).map(({ id }) => ({ id, content: renderCard(id) })),
    [layout, renderCard],
  );

  return (
    <section
      ref={gridRef}
      aria-label={label}
      className='relative grid width-full gap-large [grid-template-columns:minmax(0,1fr)] large:[grid-template-columns:repeat(6,minmax(0,1fr))]'>
      {/* Drawn ahead of the cards so the landing area sits beneath any card over it. */}
      <CardGridDropIndicators controller={controller} isRowViewport={isRowViewport} />
      {cards.map(({ content, id }) => (
        <CardGridItem key={id} cardId={id} controller={controller} isRowViewport={isRowViewport}>
          {content}
        </CardGridItem>
      ))}
    </section>
  );
};

/**
 * A grid of chart cards, two to a row, that readers rearrange by dragging a card onto another to
 * trade places and dragging the edge between two cards to trade width. Keyboard users do the same
 * from a card's drag or resize handle: Enter picks it up, arrows move it, Enter drops, and Escape
 * puts it back.
 *
 * Controlled: `layout` is the arrangement shown, and a drop hands `onLayoutChange` the next one.
 * While a drag lasts the grid previews what a drop would leave behind, so the reader sees the swap
 * or the new widths before letting go.
 */
const CardGrid: FC<CardGridProps> = (props) => (
  <DragDropProvider sensors={SENSORS} plugins={withoutCursorPlugin}>
    <CardGridSurface {...props} />
  </DragDropProvider>
);

export default CardGrid;
