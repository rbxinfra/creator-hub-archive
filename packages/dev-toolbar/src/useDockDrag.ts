import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { useLocalStorage } from '@rbx/react-utilities';
import {
  DEFAULT_DOCK_POSITION,
  dockLayerStyle,
  dockPositionStyle,
  isDefaultDockPosition,
  isSideDocked,
  popoverPlacement,
  toDockPosition,
  type DockPosition,
} from './dockPosition';

const POSITION_KEY = 'rbx-dev-toolbar:dock-position';
// Before positions were measured from the nearest edges: the dock's top-left corner.
const LEGACY_POSITION_KEY = 'rbx-dev-toolbar:position';
// Movement before a press becomes a drag, so clicks on dock buttons still work.
const DRAG_THRESHOLD = 4;
const EDGE = 8;
const NUDGE = 16;
const NUDGE_LARGE = 64;

type Point = { x: number; y: number };
type Size = { width: number; height: number };

const nudges: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const viewportSize = (): Size => ({ width: window.innerWidth, height: window.innerHeight });

// Keeps a dragged or nudged dock's top-left corner on screen.
function clamp(point: Point, size: Size): Point {
  const { width, height } = viewportSize();
  return {
    x: Math.min(Math.max(point.x, EDGE), Math.max(EDGE, width - size.width - EDGE)),
    y: Math.min(Math.max(point.y, EDGE), Math.max(EDGE, height - size.height - EDGE)),
  };
}

/**
 * Free dragging for the fixed dock, docking to an edge, a corner, or center when dropped near
 * one. The position is saved by its nearest edges, so it holds as the viewport resizes; `null`
 * is the default, docked bottom right.
 */
export function useDockDrag(dockRef: RefObject<HTMLElement | null>, onMove: () => void) {
  const [stored, setStored] = useLocalStorage<DockPosition | null>(POSITION_KEY, null);
  const [legacy, setLegacy] = useLocalStorage<Point | null>(LEGACY_POSITION_KEY, null);
  const position = stored ?? DEFAULT_DOCK_POSITION;
  // A drag follows the pointer as a top-left corner and is saved once, on drop.
  const [dragged, setDragged] = useState<Point | null>(null);
  const [fit, setFit] = useState(() => ({
    dock: { width: 0, height: 0 },
    viewport: viewportSize(),
  }));
  const suppressClick = useRef(false);
  const stopDrag = useRef<(() => void) | null>(null);

  const place = useCallback(
    (next: DockPosition) => setStored(isDefaultDockPosition(next) ? null : next),
    [setStored],
  );
  // Saves a top-left corner by its nearest edges; `snap` is how close to one docks there.
  const placeCorner = useCallback(
    (corner: Point, size: Size, snap?: number) =>
      place(
        toDockPosition(
          // Explicit fields: a DOMRect's are prototype getters, which a spread would drop.
          { left: corner.x, top: corner.y, width: size.width, height: size.height },
          viewportSize(),
          snap,
        ),
      ),
    [place],
  );

  // Converts a saved legacy position once, exactly and before paint, so the dock doesn't move.
  useLayoutEffect(() => {
    const element = dockRef.current;
    if (legacy && element) {
      const { width, height } = element.getBoundingClientRect();
      placeCorner(legacy, { width, height }, 0);
      setLegacy(null);
    }
  }, [dockRef, legacy, placeCorner, setLegacy]);

  // Tracks the dock's and viewport's sizes, so offsets shrink to fit a small viewport.
  useEffect(() => {
    const element = dockRef.current;
    if (!element) {
      return undefined;
    }
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      setFit({ dock: { width, height }, viewport: viewportSize() });
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(element);
    window.addEventListener('resize', measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [dockRef]);

  useEffect(() => () => stopDrag.current?.(), []);

  const onPointerDown = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      suppressClick.current = false;
      const element = dockRef.current;
      if (event.button !== 0 || !element) {
        return;
      }
      // Other pointers (a second finger) neither move nor end this drag.
      const { pointerId } = event;
      const start = { x: event.clientX, y: event.clientY };
      const rect = element.getBoundingClientRect();
      const offset = { x: start.x - rect.left, y: start.y - rect.top };
      let moved = false;
      let corner: Point = { x: rect.left, y: rect.top };
      const preventSelection = (selection: Event) => selection.preventDefault();
      const move = (pointer: globalThis.PointerEvent) => {
        if (pointer.pointerId !== pointerId) {
          return;
        }
        if (!moved) {
          if (Math.hypot(pointer.clientX - start.x, pointer.clientY - start.y) < DRAG_THRESHOLD) {
            return;
          }
          moved = true;
          onMove();
          window.addEventListener('selectstart', preventSelection);
        }
        corner = clamp({ x: pointer.clientX - offset.x, y: pointer.clientY - offset.y }, rect);
        setDragged(corner);
      };
      const stop = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        window.removeEventListener('selectstart', preventSelection);
        stopDrag.current = null;
      };
      const end = (pointer: globalThis.PointerEvent) => {
        if (pointer.pointerId !== pointerId) {
          return;
        }
        stop();
        if (!moved) {
          return;
        }
        // The release may land on a dock button; swallow that click (see onClickCapture).
        suppressClick.current = true;
        setDragged(null);
        placeCorner(corner, rect);
      };
      stopDrag.current?.();
      stopDrag.current = stop;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },
    [dockRef, onMove, placeCorner],
  );

  const onClickCapture = useCallback((event: MouseEvent<HTMLElement>) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      event.preventDefault();
      event.stopPropagation();
    }
  }, []);

  const reset = useCallback(() => {
    onMove();
    setStored(null);
  }, [onMove, setStored]);

  // Keyboard alternative to dragging: arrows nudge (Shift for larger steps), Home resets. A nudge
  // docks only within one step of an edge or center, so the next step away undocks it.
  const onMoveKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => {
      const element = dockRef.current;
      // Leave browser shortcuts such as Alt+Arrow (back and forward) alone; Shift is ours.
      if (!element || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }
      if (event.key === 'Home') {
        event.preventDefault();
        reset();
        return;
      }
      const direction = nudges[event.key];
      if (!direction) {
        return;
      }
      event.preventDefault();
      onMove();
      const rect = element.getBoundingClientRect();
      const step = event.shiftKey ? NUDGE_LARGE : NUDGE;
      const [dx, dy] = direction;
      placeCorner(clamp({ x: rect.left + dx * step, y: rect.top + dy * step }, rect), rect, step);
    },
    [dockRef, onMove, placeCorner, reset],
  );

  const style: CSSProperties = dragged
    ? { ...dockLayerStyle, left: dragged.x, top: dragged.y }
    : dockPositionStyle(position, fit.dock, fit.viewport);

  return {
    style,
    placement: popoverPlacement(position),
    // The layout follows the saved position, so a dock being dragged keeps its shape until dropped.
    vertical: isSideDocked(position),
    moved: stored !== null,
    onPointerDown,
    onClickCapture,
    onMoveKeyDown,
    reset,
  };
}
