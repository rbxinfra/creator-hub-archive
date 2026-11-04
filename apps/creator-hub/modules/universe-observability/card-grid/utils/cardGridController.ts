import { getCardGridSlots, type CardGridLayout, type CardGridSlot } from './cardGridLayout';
import {
  getCardGridCardWidthPx,
  getCardGridResizeWidthPx,
  type CardGridResizeSide,
} from './cardGridResize';
import type { CardGridResizeSession, CardGridSession } from './cardGridSession';

/** How a card being resized is drawn. */
export type CardGridResizeView = {
  readonly side: CardGridResizeSide;
  /** Where the dragged edge has got to. A keyboard resize steps between widths, so has none. */
  readonly liveWidthPx: number | undefined;
  /** The width the card lands at if it is let go now. */
  readonly snapWidthPx: number | undefined;
  /** Whether letting go now changes the card's width. */
  readonly willChange: boolean;
};

/** Everything one card needs to draw itself, and nothing about any other card. */
export type CardGridItemSnapshot = {
  /** Where the card is drawn. */
  readonly slot: CardGridSlot | undefined;
  /** The slot the card rests in while no drag moves it, which decides which edge it can resize. */
  readonly restingSlot: CardGridSlot | undefined;
  /** The card is being carried, by the pointer or the keyboard. */
  readonly isMoveSource: boolean;
  readonly resize: CardGridResizeView | null;
};

/** What the grid as a whole draws while a card is carried. */
export type CardGridDropSnapshot = {
  /** A card is being carried, and anywhere on the grid is somewhere it can be dropped. */
  readonly isMoving: boolean;
  /** Where the carried card lands if it is let go now, or null if letting go puts it back. */
  readonly dropSlot: CardGridSlot | null;
  /** The carried card's height, so a drop area alone in its row still holds the row open. */
  readonly dropHeightPx: number | undefined;
};

const NO_DROP: CardGridDropSnapshot = { isMoving: false, dropSlot: null, dropHeightPx: undefined };

export type CardGridControllerConfig = {
  /** Receives the layout a drop leaves behind. The page is expected to hand it back as committed. */
  readonly onLayoutChange: (layout: CardGridLayout) => void;
  /**
   * Whether cards share rows at the current viewport width. Where they stack in one column, up and
   * down arrows walk reading order rather than rows.
   */
  readonly isRowViewport: boolean;
};

const DEFAULT_CONFIG: CardGridControllerConfig = {
  onLayoutChange: () => undefined,
  isRowViewport: true,
};

const isSameSlot = (first: CardGridSlot | undefined, second: CardGridSlot | undefined): boolean =>
  first === second ||
  (first !== undefined &&
    second !== undefined &&
    first.id === second.id &&
    first.position === second.position &&
    first.rowIndex === second.rowIndex &&
    first.slotIndex === second.slotIndex &&
    first.rowCardCount === second.rowCardCount &&
    first.isLastRow === second.isLastRow &&
    first.columnSpan === second.columnSpan &&
    first.startColumn === second.startColumn);

const isSameResizeView = (
  first: CardGridResizeView | null,
  second: CardGridResizeView | null,
): boolean =>
  first === second ||
  (first !== null &&
    second !== null &&
    first.side === second.side &&
    first.liveWidthPx === second.liveWidthPx &&
    first.snapWidthPx === second.snapWidthPx &&
    first.willChange === second.willChange);

const isSameSnapshot = (first: CardGridItemSnapshot, second: CardGridItemSnapshot): boolean =>
  isSameSlot(first.slot, second.slot) &&
  isSameSlot(first.restingSlot, second.restingSlot) &&
  first.isMoveSource === second.isMoveSource &&
  isSameResizeView(first.resize, second.resize);

const isSameDropSnapshot = (first: CardGridDropSnapshot, second: CardGridDropSnapshot): boolean =>
  first.isMoving === second.isMoving &&
  isSameSlot(first.dropSlot ?? undefined, second.dropSlot ?? undefined) &&
  first.dropHeightPx === second.dropHeightPx;

const getResizeView = (session: CardGridResizeSession): CardGridResizeView => {
  const { columnSpan, deltaX, metrics, side, startColumnSpan } = session;
  return {
    side,
    liveWidthPx: metrics
      ? getCardGridResizeWidthPx(metrics, startColumnSpan, side, deltaX)
      : undefined,
    snapWidthPx: metrics ? getCardGridCardWidthPx(metrics, columnSpan) : undefined,
    willChange: columnSpan !== startColumnSpan,
  };
};

/**
 * The live state of one card grid, kept outside React.
 *
 * The engine writes drag sessions in; each card subscribes to its own slice through
 * `useSyncExternalStore`. Slices are cached by value, so a drag re-renders only the cards whose
 * drawing actually changed — never the rest of the page, and never a card's chart for a pointer
 * move that only touched another card.
 *
 * Before any change moves a card, the store notes where each affected card is on screen, which is
 * the "first" half of the FLIP animation that slides it to its new slot.
 */
export class CardGridController {
  #committed: CardGridLayout;
  /** A dropped layout, drawn until the page hands it back as committed so a drop never flickers. */
  #settled: CardGridLayout | null = null;
  #session: CardGridSession | null = null;
  #isKeyboardSession = false;
  #config: CardGridControllerConfig = DEFAULT_CONFIG;
  #gridElement: HTMLElement | null = null;
  #focusToRestore: HTMLElement | null = null;
  #carriedCardHeightPx: number | undefined = undefined;
  #dropSnapshot: CardGridDropSnapshot = NO_DROP;
  readonly #listeners = new Set<() => void>();
  readonly #elements = new Map<string, HTMLElement>();
  readonly #snapshots = new Map<string, CardGridItemSnapshot>();
  readonly #firstRects = new Map<string, DOMRect>();
  readonly #slotsByLayout = new WeakMap<CardGridLayout, ReadonlyMap<string, CardGridSlot>>();

  constructor(committed: CardGridLayout) {
    this.#committed = committed;
  }

  get config(): CardGridControllerConfig {
    return this.#config;
  }

  setConfig(config: CardGridControllerConfig): void {
    this.#config = config;
  }

  get gridElement(): HTMLElement | null {
    return this.#gridElement;
  }

  setGridElement(element: HTMLElement | null): void {
    this.#gridElement = element;
  }

  getElement(cardId: string): HTMLElement | undefined {
    return this.#elements.get(cardId);
  }

  registerElement(cardId: string, element: HTMLElement | null): void {
    if (element) {
      this.#elements.set(cardId, element);
      return;
    }
    this.#elements.delete(cardId);
    this.#snapshots.delete(cardId);
    this.#firstRects.delete(cardId);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  getSession(): CardGridSession | null {
    return this.#session;
  }

  isKeyboardSession(): boolean {
    return this.#isKeyboardSession;
  }

  /** The layout drawn while no drag is under way. */
  getRestingLayout(): CardGridLayout {
    return this.#settled ?? this.#committed;
  }

  getSlots(layout: CardGridLayout): ReadonlyMap<string, CardGridSlot> {
    let slots = this.#slotsByLayout.get(layout);
    if (!slots) {
      slots = new Map(getCardGridSlots(layout).map((slot) => [slot.id, slot]));
      this.#slotsByLayout.set(layout, slots);
    }
    return slots;
  }

  /** Takes the layout the page now holds. Call it from a layout effect, since it notifies. */
  commit(layout: CardGridLayout): void {
    if (layout === this.#committed && this.#settled === null) {
      return;
    }
    this.#change(() => {
      this.#committed = layout;
      this.#settled = null;
    });
    this.#restoreFocus();
  }

  startSession(
    session: CardGridSession,
    isKeyboard: boolean,
    focusedElement: Element | null,
  ): void {
    // A keyboard drop can reorder the cards, and moving a focused element drops its focus, so the
    // control the drag started from is remembered and handed focus back once the page commits.
    this.#focusToRestore =
      isKeyboard && focusedElement instanceof HTMLElement ? focusedElement : null;
    this.#carriedCardHeightPx =
      session.kind === 'move'
        ? this.#elements.get(session.activeId)?.getBoundingClientRect().height
        : undefined;
    this.#change(() => {
      this.#session = session;
      this.#isKeyboardSession = isKeyboard;
    });
  }

  updateSession(session: CardGridSession): void {
    if (session === this.#session) {
      return;
    }
    this.#change(() => {
      this.#session = session;
    });
  }

  /** Ends the drag, drawing `droppedLayout` until the page commits it. */
  endSession(droppedLayout: CardGridLayout | null): void {
    const session = this.#session;
    if (!session) {
      return;
    }
    if (!droppedLayout) {
      this.#focusToRestore = null;
    }
    // A card carried by the pointer floated above the grid rather than sitting in its slot, so it
    // lands in its new slot directly instead of sliding there from the slot it left.
    const landingCardId =
      session.kind === 'move' && !this.#isKeyboardSession ? session.activeId : null;
    this.#change(() => {
      this.#session = null;
      this.#isKeyboardSession = false;
      this.#carriedCardHeightPx = undefined;
      this.#settled = droppedLayout ?? this.#settled;
    }, landingCardId);
  }

  /** Where a card was on screen before its last move, if it has an animation to play. */
  takeFirstRect(cardId: string): DOMRect | undefined {
    const rect = this.#firstRects.get(cardId);
    this.#firstRects.delete(cardId);
    return rect;
  }

  itemSnapshot = (cardId: string): CardGridItemSnapshot => {
    const session = this.#session;
    const next: CardGridItemSnapshot = {
      slot: this.#getPlacement(cardId),
      restingSlot: this.getSlots(session?.committed ?? this.getRestingLayout()).get(cardId),
      isMoveSource: session?.kind === 'move' && session.activeId === cardId,
      resize:
        session?.kind === 'resize' && session.activeId === cardId ? getResizeView(session) : null,
    };
    const previous = this.#snapshots.get(cardId);
    if (previous && isSameSnapshot(previous, next)) {
      return previous;
    }
    this.#snapshots.set(cardId, next);
    return next;
  };

  dropSnapshot = (): CardGridDropSnapshot => {
    const session = this.#session;
    if (session?.kind !== 'move') {
      this.#dropSnapshot = NO_DROP;
      return NO_DROP;
    }
    const next: CardGridDropSnapshot = {
      isMoving: true,
      // Aimed at nothing, a drop puts the card back where it was, so there is no new place to show.
      dropSlot:
        session.target === null
          ? null
          : (this.getSlots(session.preview).get(session.activeId) ?? null),
      dropHeightPx: this.#carriedCardHeightPx,
    };
    if (!isSameDropSnapshot(this.#dropSnapshot, next)) {
      this.#dropSnapshot = next;
    }
    return this.#dropSnapshot;
  };

  #getPlacement(cardId: string): CardGridSlot | undefined {
    const session = this.#session;
    // dnd-kit floats a card the pointer carries from wherever its element sits, so that card stays
    // in the slot it started from while the others preview the swap around it.
    const isPinned =
      session?.kind === 'move' && session.activeId === cardId && !this.#isKeyboardSession;
    const layout = isPinned ? session.committed : (session?.preview ?? this.getRestingLayout());
    return this.getSlots(layout).get(cardId);
  }

  #change(mutate: () => void, landingCardId: string | null = null): void {
    const before = new Map(
      [...this.#elements.keys()].map((cardId) => [cardId, this.#getPlacement(cardId)]),
    );
    mutate();
    for (const [cardId, element] of this.#elements) {
      if (cardId === landingCardId) {
        this.#firstRects.delete(cardId);
      } else if (!isSameSlot(before.get(cardId), this.#getPlacement(cardId))) {
        // Nothing has been redrawn yet, so this is where the card is on screen right now.
        this.#firstRects.set(cardId, element.getBoundingClientRect());
      }
    }
    for (const listener of this.#listeners) {
      listener();
    }
  }

  #restoreFocus(): void {
    const element = this.#focusToRestore;
    this.#focusToRestore = null;
    if (element?.isConnected && element.ownerDocument.activeElement !== element) {
      element.focus({ preventScroll: true });
    }
  }
}
