// Matches dnd-kit's drop animation timing so reorders and drops settle together.
export const TABLE_COLUMN_DRAG_DURATION_MS = 250;
export const TABLE_COLUMN_DRAG_EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';

/**
 * Pass as `useSortable({ transition })` when {@link playReorderAnimation} owns
 * reorder motion. `@dnd-kit/react` merges `null` with its default transition,
 * so only a zero duration keeps dnd-kit from stacking a second, stale-shape
 * animation on top.
 */
export const SORTABLE_TRANSITION_DISABLED = { duration: 0, idle: false } as const;

const REORDER_ANIMATION_ID = 'table-column-reorder';

export const prefersReducedMotion = () =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type ReorderAnimationItem = {
  /** Element whose box stands for the item's position. */
  readonly measure: HTMLElement;
  /** Elements that move with the item, e.g. every cell of a table column. */
  readonly targets: readonly HTMLElement[];
};

/** Items in rendered order, keyed by column key. */
export type ReorderAnimationItems = ReadonlyMap<string, ReorderAnimationItem>;

export type ReorderPosition = {
  readonly x: number;
  readonly y: number;
};

export type LayoutBox = {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
};

const parseTranslate = (translate: string): ReorderPosition => {
  if (!translate || translate === 'none') {
    return { x: 0, y: 0 };
  }
  const [x = '0', y = '0'] = translate.split(' ');
  return { x: Number.parseFloat(x) || 0, y: Number.parseFloat(y) || 0 };
};

/** Viewport box of the element's layout slot, excluding any in-flight reorder translation. */
export const getLayoutBox = (element: Element): LayoutBox => {
  const { left, top, width, height } = element.getBoundingClientRect();
  const offset = parseTranslate(window.getComputedStyle(element).translate);
  return { left: left - offset.x, top: top - offset.y, width, height };
};

/** Records where each item currently appears, including in-flight reorder animations. */
export const captureReorderPositions = (
  items: ReorderAnimationItems,
): ReadonlyMap<string, ReorderPosition> =>
  new Map(
    Array.from(items, ([key, { measure }]) => {
      const { left, top } = measure.getBoundingClientRect();
      return [key, { x: left, y: top }];
    }),
  );

const canAnimate = (element: HTMLElement) =>
  typeof element.animate === 'function' && typeof element.getAnimations === 'function';

/**
 * Jumps CSS transitions in `element` and its subtree to their end state, so a
 * drag that starts right after a style change measures the settled layout.
 */
export const finishCssTransitions = (element: HTMLElement) => {
  if (!canAnimate(element) || typeof CSSTransition === 'undefined') {
    return;
  }
  // `getAnimations` flushes pending style changes, so just-triggered transitions are included.
  element.getAnimations({ subtree: true }).forEach((animation) => {
    if (animation instanceof CSSTransition) {
      animation.finish();
    }
  });
};

const cancelReorderAnimation = (element: HTMLElement) => {
  if (!canAnimate(element)) {
    return;
  }
  element.getAnimations().forEach((animation) => {
    if (animation.id === REORDER_ANIMATION_ID) {
      animation.cancel();
    }
  });
};

/**
 * Slides items from their captured positions to their new layout slots.
 * Starting from the captured on-screen position keeps interrupted
 * animations continuous when the order changes again mid-flight.
 */
export const playReorderAnimation = (
  firstPositions: ReadonlyMap<string, ReorderPosition>,
  items: ReorderAnimationItems,
) => {
  items.forEach(({ targets }) => targets.forEach(cancelReorderAnimation));
  if (prefersReducedMotion()) {
    return;
  }
  const moves = Array.from(items).flatMap(([key, item]) => {
    const first = firstPositions.get(key);
    if (!first) {
      return [];
    }
    const { left, top } = item.measure.getBoundingClientRect();
    const deltaX = first.x - left;
    const deltaY = first.y - top;
    return Math.abs(deltaX) < 0.5 && Math.abs(deltaY) < 0.5 ? [] : [{ item, deltaX, deltaY }];
  });
  moves.forEach(({ item, deltaX, deltaY }) => {
    item.targets.forEach((target) => {
      if (!canAnimate(target)) {
        return;
      }
      const animation = target.animate(
        { translate: [`${deltaX}px ${deltaY}px`, '0px 0px'] },
        { duration: TABLE_COLUMN_DRAG_DURATION_MS, easing: TABLE_COLUMN_DRAG_EASING },
      );
      animation.id = REORDER_ANIMATION_ID;
    });
  });
};
