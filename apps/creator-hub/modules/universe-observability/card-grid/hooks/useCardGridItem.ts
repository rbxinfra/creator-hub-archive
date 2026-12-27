import type { CSSProperties } from 'react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from 'react';
import { Feedback } from '@dnd-kit/dom';
import { isKeyboardEvent } from '@dnd-kit/dom/utilities';
import { useDraggable } from '@dnd-kit/react';
import type {
  ChartCardDragDropOptions,
  ChartCardResizeCue,
  ChartCardResizeSide,
} from '@rbx/analytics-ui';
import type { CardGridController } from '../utils/cardGridController';
import type { CardGridDraggableData } from '../utils/cardGridDragData';
import { getCardGridPlacement } from '../utils/cardGridPlacement';
import { getCardGridResizeHandles, type CardGridResizeSide } from '../utils/cardGridResize';

// A card the pointer carries floats in dnd-kit's top layer. A keyboard drag has no pointer to
// follow, so the card steps between slots in place instead. The drop tween is off because a drop
// lands the card in its new slot rather than the one it floated away from.
const MOVE_PLUGINS = [
  Feedback.configure({
    feedback: (_source, manager) =>
      isKeyboardEvent(manager.dragOperation.activatorEvent) ? 'none' : 'default',
    dropAnimation: null,
  }),
];
// A resize moves an edge rather than carrying the card anywhere, so it has nothing to float.
const RESIZE_PLUGINS = [Feedback.configure({ feedback: 'none' })];

const NO_HANDLES: readonly CardGridResizeSide[] = [];
const RESIZING_CARD_Z_INDEX = 1;
const REFLOW_DURATION_MS = 200;
const REFLOW_EASING = 'cubic-bezier(0.2, 0, 0, 1)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

// The controls `@rbx/analytics-ui`'s `ChartCardDragAndResizeContainer` draws carry these data
// attributes, which is the contract that lets the grid wire them up as draggables.
const DRAG_HANDLE_SELECTOR = '[data-chart-drag-handle]';
const RESIZE_HANDLE_SELECTORS: Record<ChartCardResizeSide, string> = {
  left: '[data-chart-resize-handle="left"]',
  right: '[data-chart-resize-handle="right"]',
};

const findControl = (element: HTMLElement | null, selector: string): HTMLElement | null =>
  element?.querySelector<HTMLElement>(selector) ?? null;

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;

type UseCardGridItemOptions = {
  readonly controller: CardGridController;
  readonly cardId: string;
  readonly isRowViewport: boolean;
};

/**
 * One card in a card grid: its place in the grid, its drag handle and resize handles, and the
 * options its chart card chrome draws drag and resize feedback from.
 *
 * The card reads only its own slice of the grid's store, so it re-renders when its own drawing
 * changes and not for a drag that leaves it where it was. When its slot does change, it slides
 * there from wherever it was on screen rather than jumping.
 */
const useCardGridItem = ({ cardId, controller, isRowViewport }: UseCardGridItemOptions) => {
  const getSnapshot = useCallback(() => controller.itemSnapshot(cardId), [cardId, controller]);
  const snapshot = useSyncExternalStore(controller.subscribe, getSnapshot, getSnapshot);
  const { isMoveSource, resize, restingSlot, slot } = snapshot;
  const handles = restingSlot ? getCardGridResizeHandles(restingSlot, isRowViewport) : NO_HANDLES;
  const canResizeLeft = handles.includes('left');
  const canResizeRight = handles.includes('right');

  const moveData = useMemo<CardGridDraggableData>(
    () => ({ cardGrid: { kind: 'move', cardId } }),
    [cardId],
  );
  const leftResizeData = useMemo<CardGridDraggableData>(
    () => ({ cardGrid: { kind: 'resize', cardId, side: 'left' } }),
    [cardId],
  );
  const rightResizeData = useMemo<CardGridDraggableData>(
    () => ({ cardGrid: { kind: 'resize', cardId, side: 'right' } }),
    [cardId],
  );
  const { handleRef: moveHandleRef, ref: moveRef } = useDraggable({
    id: cardId,
    data: moveData,
    plugins: MOVE_PLUGINS,
  });
  const { ref: leftResizeRef } = useDraggable({
    id: `${cardId}:resize:left`,
    data: leftResizeData,
    disabled: !canResizeLeft,
    plugins: RESIZE_PLUGINS,
  });
  const { ref: rightResizeRef } = useDraggable({
    id: `${cardId}:resize:right`,
    data: rightResizeData,
    disabled: !canResizeRight,
    plugins: RESIZE_PLUGINS,
  });

  const elementRef = useRef<HTMLElement | null>(null);
  const ref = useCallback(
    (element: HTMLDivElement | null) => {
      elementRef.current = element;
      controller.registerElement(cardId, element);
      moveRef(element);
      // The card's chrome mounts before its wrapper's ref runs, so the drag handle is there.
      moveHandleRef(findControl(element, DRAG_HANDLE_SELECTOR));
    },
    [cardId, controller, moveHandleRef, moveRef],
  );

  // The chrome draws resize handles for whichever edge the card's slot allows, so they are wired
  // up whenever that can change rather than only when the card mounts.
  useLayoutEffect(() => {
    leftResizeRef(
      canResizeLeft ? findControl(elementRef.current, RESIZE_HANDLE_SELECTORS.left) : null,
    );
    rightResizeRef(
      canResizeRight ? findControl(elementRef.current, RESIZE_HANDLE_SELECTORS.right) : null,
    );
  }, [canResizeLeft, canResizeRight, leftResizeRef, rightResizeRef]);

  const animationRef = useRef<Animation | null>(null);
  // FLIP: the store noted where the card was on screen before its slot changed, and the new slot
  // is already laid out here, so the card is shifted back to where it was and eased to rest.
  useLayoutEffect(() => {
    const element = elementRef.current;
    const firstRect = controller.takeFirstRect(cardId);
    if (!element || !firstRect || typeof element.animate !== 'function' || prefersReducedMotion()) {
      return;
    }
    animationRef.current?.cancel();
    const lastRect = element.getBoundingClientRect();
    const deltaX = firstRect.left - lastRect.left;
    const deltaY = firstRect.top - lastRect.top;
    if (deltaX === 0 && deltaY === 0) {
      return;
    }
    animationRef.current = element.animate(
      [{ transform: `translate(${deltaX}px, ${deltaY}px)` }, { transform: 'none' }],
      { duration: REFLOW_DURATION_MS, easing: REFLOW_EASING },
    );
  }, [cardId, controller, snapshot]);

  // Once dnd-kit is carrying the card, its motion is dnd-kit's alone.
  useLayoutEffect(() => {
    if (isMoveSource) {
      animationRef.current?.cancel();
    }
  }, [isMoveSource]);

  useEffect(() => () => animationRef.current?.cancel(), []);

  const style = useMemo<CSSProperties | undefined>(() => {
    if (!slot) {
      return undefined;
    }
    const placement = getCardGridPlacement(slot, isRowViewport);
    if (resize?.liveWidthPx === undefined) {
      return placement;
    }
    return {
      ...placement,
      width: resize.liveWidthPx,
      // The dragged edge follows the pointer while the other edge stays put, so the card holds to
      // the side of its slot it is not being dragged from.
      justifySelf: resize.side === 'right' ? 'start' : 'end',
      // Drawn over its row partner while it reaches into the partner's slot.
      position: 'relative',
      zIndex: RESIZING_CARD_Z_INDEX,
    };
  }, [isRowViewport, resize, slot]);

  // Only the parts of a resize the chrome draws, so the chrome is left alone as the live edge
  // follows the pointer and changes only when the width it would land at does.
  const isResizing = resize !== null;
  const resizeSide = resize?.side ?? null;
  const resizeSnapWidthPx = resize?.snapWidthPx;
  let resizeCue: ChartCardResizeCue = null;
  if (resize) {
    resizeCue = resize.willChange ? 'ready' : 'idle';
  }
  const dragDropOptions = useMemo<ChartCardDragDropOptions>(
    () => ({
      isEnabled: true,
      containerItemId: cardId,
      isDragging: isMoveSource,
      resizeOptions: {
        isEnabled: handles.length > 0,
        handles: [...handles],
        isResizing,
        activeHandle: resizeSide,
        cue: resizeCue,
        snapPreviewWidthPx: resizeSnapWidthPx,
        snapPreviewAnchor: resizeSide ?? undefined,
      },
    }),
    [cardId, handles, isMoveSource, isResizing, resizeCue, resizeSide, resizeSnapWidthPx],
  );

  return { ref, style, dragDropOptions };
};

export default useCardGridItem;
