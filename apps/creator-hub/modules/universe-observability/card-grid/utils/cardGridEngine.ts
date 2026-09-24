import type { DragDropManager } from '@dnd-kit/dom';
import { Scroller, StyleInjector } from '@dnd-kit/dom';
import { getScrollableAncestors, isKeyboardEvent } from '@dnd-kit/dom/utilities';
import type { CardGridController } from './cardGridController';
import { getCardGridDragData, type CardGridDragData } from './cardGridDragData';
import type { CardGridLayout } from './cardGridLayout';
import type { CardGridMetrics } from './cardGridResize';
import {
  beginCardGridMove,
  beginCardGridResize,
  getCardGridDirection,
  getCardGridDropLayout,
  getCardGridMoveTarget,
  getCardGridResizeDirection,
  moveCardGridSessionOver,
  resizeCardGridSessionTo,
  stepCardGridMove,
  stepCardGridResize,
  type CardGridCardRect,
  type CardGridPoint,
  type CardGridSession,
} from './cardGridSession';

/**
 * The slice of a dnd-kit drag operation the engine reads. Both a monitor event's snapshot and the
 * manager's live operation satisfy it.
 */
type DragOperationView = {
  readonly source: { readonly data?: unknown } | null;
  readonly position: { readonly current: CardGridPoint };
  readonly activatorEvent: Event | null;
};

// Capture, so scrolls of any scrollable ancestor reach the listener; passive, since it never
// prevents one.
const SCROLL_LISTENER_OPTIONS = { capture: true, passive: true } as const;
const KEYDOWN_LISTENER_OPTIONS = { capture: true } as const;
const CURSOR_CSS: Record<CardGridDragData['kind'], string> = {
  move: '* { cursor: grabbing !important; }',
  resize: '* { cursor: ew-resize !important; }',
};

/** Reads the grid's width and column gap, or null if it has not been laid out. */
export const readCardGridMetrics = (gridElement: HTMLElement | null): CardGridMetrics | null => {
  const gridWidthPx = gridElement?.getBoundingClientRect().width ?? 0;
  if (!gridElement || gridWidthPx <= 0) {
    return null;
  }
  const columnGapPx = Number.parseFloat(window.getComputedStyle(gridElement).columnGap);
  return { gridWidthPx, columnGapPx: Number.isFinite(columnGapPx) ? columnGapPx : 0 };
};

const getOrigin = (element: Element | null): CardGridPoint | null => {
  if (!element) {
    return null;
  }
  const { left, top } = element.getBoundingClientRect();
  return { x: left, y: top };
};

const toGridSpace = (point: CardGridPoint, origin: CardGridPoint): CardGridPoint => ({
  x: point.x - origin.x,
  y: point.y - origin.y,
});

/**
 * Turns dnd-kit's drag events into card grid sessions. It is the one place a drag's start,
 * movement, and end are decided, and it listens on the manager's monitor rather than through
 * `DragDropProvider` props, so it touches no React and needs no refs to dodge stale callbacks.
 *
 * A pointer carrying a card is measured in the grid's own coordinates against the grid's live
 * position, so a page that scrolls mid-drag — dnd-kit's auto-scroll included — keeps the target
 * under the pointer. A pointer resize only needs the pointer's sideways travel. Keyboard drags
 * ignore the pointer altogether: arrows step the target a card or a width at a time, while Enter,
 * Space, and Escape are left to dnd-kit to drop or cancel.
 */
export class CardGridEngine {
  readonly #manager: DragDropManager;
  readonly #controller: CardGridController;
  readonly #unsubscribers: ReadonlyArray<() => void>;
  #isKeyboard = false;
  /** Where the pointer started across the viewport, which a resize measures its travel from. */
  #startPointerX = 0;
  /** Where the cards sat when a pointer move began, relative to the grid. */
  #cardRects: readonly CardGridCardRect[] = [];
  #releaseCursor: (() => void) | null = null;
  #restoreScrollTargets: (() => void) | null = null;
  #pendingCommitFrame: number | null = null;

  constructor(manager: DragDropManager, controller: CardGridController) {
    this.#manager = manager;
    this.#controller = controller;
    const { monitor } = manager;
    this.#unsubscribers = [
      monitor.addEventListener('dragstart', ({ operation }) => this.#start(operation)),
      // dnd-kit reports a move before it updates the operation's position, so the operation still
      // holds the previous point and the one the pointer has reached arrives as `to`.
      monitor.addEventListener('dragmove', ({ operation, to }) =>
        this.#move(to ?? operation.position.current),
      ),
      monitor.addEventListener('dragend', ({ canceled }) => this.#end(canceled)),
    ];
  }

  destroy(): void {
    this.#unsubscribers.forEach((unsubscribe) => unsubscribe());
    this.#stopListening();
    if (this.#pendingCommitFrame !== null) {
      cancelAnimationFrame(this.#pendingCommitFrame);
    }
  }

  #start(operation: DragOperationView): void {
    const dragData = getCardGridDragData(operation.source?.data);
    const origin = getOrigin(this.#controller.gridElement);
    if (!dragData || !origin) {
      return;
    }
    const isKeyboard = isKeyboardEvent(operation.activatorEvent);
    const base = this.#controller.getRestingLayout();
    const session = this.#beginSession(base, dragData, isKeyboard, origin);
    if (!session) {
      return;
    }
    this.#isKeyboard = isKeyboard;
    this.#startPointerX = operation.position.current.x;
    this.#controller.startSession(session, isKeyboard, document.activeElement);
    this.#startListening(dragData.kind);
  }

  #beginSession(
    base: CardGridLayout,
    dragData: CardGridDragData,
    isKeyboard: boolean,
    origin: CardGridPoint,
  ): CardGridSession | null {
    if (dragData.kind === 'move') {
      if (!this.#controller.getSlots(base).has(dragData.cardId)) {
        return null;
      }
      this.#cardRects = isKeyboard ? [] : this.#measureCardRects(base, origin);
      return beginCardGridMove(base, dragData.cardId);
    }
    // A pointer resize follows the edge across the measured grid; a keyboard one steps between
    // widths, so has nothing to measure.
    const metrics = isKeyboard ? null : readCardGridMetrics(this.#controller.gridElement);
    if (!isKeyboard && !metrics) {
      return null;
    }
    return beginCardGridResize(base, dragData.cardId, dragData.side, metrics);
  }

  #measureCardRects(layout: CardGridLayout, origin: CardGridPoint): CardGridCardRect[] {
    return [...this.#controller.getSlots(layout).keys()].flatMap((cardId) => {
      const element = this.#controller.getElement(cardId);
      if (!element) {
        return [];
      }
      const { bottom, left, right, top } = element.getBoundingClientRect();
      return [
        {
          id: cardId,
          rect: {
            left: left - origin.x,
            top: top - origin.y,
            right: right - origin.x,
            bottom: bottom - origin.y,
          },
        },
      ];
    });
  }

  #move(pointer: CardGridPoint): void {
    const session = this.#controller.getSession();
    if (!session || this.#isKeyboard) {
      return;
    }
    if (session.kind === 'resize') {
      // Scrolling never moves the grid sideways, so the pointer's own sideways travel is the
      // edge's. Not measuring the grid spares a forced layout on every frame of the drag, whose
      // previous frame has just restyled the card.
      this.#controller.updateSession(
        resizeCardGridSessionTo(session, pointer.x - this.#startPointerX),
      );
      return;
    }
    const origin = getOrigin(this.#controller.gridElement);
    if (!origin) {
      return;
    }
    const target = getCardGridMoveTarget(
      this.#cardRects,
      toGridSpace(pointer, origin),
      session.target,
    );
    this.#controller.updateSession(moveCardGridSessionOver(session, target));
  }

  #end(isCanceled: boolean): void {
    const session = this.#controller.getSession();
    try {
      if (!session) {
        return;
      }
      const droppedLayout = getCardGridDropLayout(session, isCanceled);
      this.#controller.endSession(droppedLayout);
      if (droppedLayout) {
        this.#commitOnceSettled(droppedLayout);
      }
    } finally {
      // Always clean up, even if ending the session threw, so nothing leaks into the next drag.
      this.#stopListening();
      this.#isKeyboard = false;
      this.#cardRects = [];
    }
  }

  /**
   * Hands a drop to the page once dnd-kit has finished tidying up after the drag. dnd-kit puts a
   * card it floated back where its placeholder stood, so a page that reorders the cards before then
   * has the reorder undone behind React's back. The store already draws the dropped layout, so the
   * wait never shows.
   */
  #commitOnceSettled(layout: CardGridLayout): void {
    const commitIfSettled = () => {
      if (!this.#manager.dragOperation.status.idle) {
        this.#pendingCommitFrame = requestAnimationFrame(commitIfSettled);
        return;
      }
      this.#pendingCommitFrame = null;
      this.#controller.config.onLayoutChange(layout);
    };
    this.#pendingCommitFrame = requestAnimationFrame(commitIfSettled);
  }

  #startListening(kind: CardGridDragData['kind']): void {
    if (this.#isKeyboard) {
      window.addEventListener('keydown', this.#handleKeyDown, KEYDOWN_LISTENER_OPTIONS);
      return;
    }
    if (kind === 'move') {
      // dnd-kit reports no movement while the page scrolls under a still pointer.
      window.addEventListener('scroll', this.#handleScroll, SCROLL_LISTENER_OPTIONS);
    }
    // dnd-kit defaults to scrolling whatever is under the pointer, including a card's logs.
    // A reorder may scroll the grid's page ancestors; a resize must keep everything still.
    const scroller = this.#manager.registry.plugins.get(Scroller);
    const gridElement = this.#controller.gridElement;
    if (scroller && gridElement) {
      const getOriginalScrollTargets = scroller.getScrollableElements;
      scroller.getScrollableElements = () =>
        kind === 'move' ? getScrollableAncestors(gridElement) : null;
      this.#restoreScrollTargets = () => {
        scroller.getScrollableElements = getOriginalScrollTargets;
      };
    }
    // The grid leaves dnd-kit's own cursor plugin out, since it would show a grabbing hand over a
    // resize too, and shows the cursor this kind of drag calls for instead.
    this.#releaseCursor =
      this.#manager.registry.plugins.get(StyleInjector)?.register(CURSOR_CSS[kind]) ?? null;
  }

  #stopListening(): void {
    window.removeEventListener('keydown', this.#handleKeyDown, KEYDOWN_LISTENER_OPTIONS);
    window.removeEventListener('scroll', this.#handleScroll, SCROLL_LISTENER_OPTIONS);
    this.#releaseCursor?.();
    this.#releaseCursor = null;
    this.#restoreScrollTargets?.();
    this.#restoreScrollTargets = null;
  }

  readonly #handleScroll = (): void => {
    const operation = this.#manager.dragOperation;
    if (operation.status.dragging) {
      this.#move(operation.position.current);
    }
  };

  readonly #handleKeyDown = (event: KeyboardEvent): void => {
    const session = this.#controller.getSession();
    const direction = getCardGridDirection(event.key);
    if (!session || direction === null) {
      return;
    }
    // Arrows are the grid's to interpret. This listener runs ahead of dnd-kit's keyboard sensor,
    // which would otherwise also nudge the drag by pixels.
    event.preventDefault();
    event.stopImmediatePropagation();
    if (session.kind === 'move') {
      this.#controller.updateSession(
        stepCardGridMove(session, direction, this.#controller.config.isRowViewport),
      );
      return;
    }
    const resizeDirection = getCardGridResizeDirection(event.key);
    if (resizeDirection !== null) {
      this.#controller.updateSession(stepCardGridResize(session, resizeDirection));
    }
  };
}
