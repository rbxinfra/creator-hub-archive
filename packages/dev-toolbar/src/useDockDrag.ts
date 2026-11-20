import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type RefObject,
} from 'react';
import { useLocalStorage } from '@rbx/react-utilities';

const POSITION_KEY = 'rbx-dev-toolbar:position';
// Movement before a press becomes a drag, so clicks on dock buttons still work.
const DRAG_THRESHOLD = 4;
const EDGE = 8;
// Dropping this close to the default spot clears the stored position.
const HOME_TOLERANCE = 32;
const HOME_BOTTOM = 24;
const NUDGE = 16;
const NUDGE_LARGE = 64;

export type DockPosition = { x: number; y: number };
type Size = { width: number; height: number };

function clamp(position: DockPosition, size: Size): DockPosition {
  return {
    x: Math.min(Math.max(position.x, EDGE), Math.max(EDGE, window.innerWidth - size.width - EDGE)),
    y: Math.min(
      Math.max(position.y, EDGE),
      Math.max(EDGE, window.innerHeight - size.height - EDGE),
    ),
  };
}

function isHome(position: DockPosition, size: Size) {
  return (
    Math.abs(position.x - (window.innerWidth - size.width) / 2) <= HOME_TOLERANCE &&
    Math.abs(position.y - (window.innerHeight - size.height - HOME_BOTTOM)) <= HOME_TOLERANCE
  );
}

const nudges: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * Free-position dragging for the fixed dock, saved across reloads. `null` means the default
 * bottom-center placement; any other value is the dock's top-left corner in viewport pixels.
 */
export function useDockDrag(dockRef: RefObject<HTMLElement | null>, onMove: () => void) {
  const [stored, setStored] = useLocalStorage<DockPosition | null>(POSITION_KEY, null);
  // A drag follows the pointer here and is saved once, on drop.
  const [dragged, setDragged] = useState<DockPosition | null>(null);
  const position = dragged ?? stored;
  const latest = useRef(position);
  const suppressClick = useRef(false);
  const stopDrag = useRef<(() => void) | null>(null);
  const positioned = position !== null;

  const place = useCallback(
    (next: DockPosition | null) => {
      latest.current = next;
      setStored(next);
    },
    [setStored],
  );

  // Other tabs and toolbar instances change the stored position too. Declared before the effect
  // below so it reclamps the current position.
  useEffect(() => {
    latest.current = stored;
  }, [stored]);

  // Keep a placed dock on screen when the viewport shrinks or the dock grows (e.g. restore).
  useEffect(() => {
    const element = dockRef.current;
    if (!positioned || !element) {
      return undefined;
    }
    const reclamp = () => {
      const current = latest.current;
      if (current) {
        const next = clamp(current, element.getBoundingClientRect());
        if (next.x !== current.x || next.y !== current.y) {
          place(next);
        }
      }
    };
    reclamp();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(reclamp);
    observer?.observe(element);
    window.addEventListener('resize', reclamp);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', reclamp);
    };
  }, [dockRef, place, positioned]);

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
        latest.current = clamp(
          { x: pointer.clientX - offset.x, y: pointer.clientY - offset.y },
          rect,
        );
        setDragged(latest.current);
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
        const current = latest.current;
        setDragged(null);
        place(current && isHome(current, rect) ? null : current);
      };
      stopDrag.current?.();
      stopDrag.current = stop;
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    },
    [dockRef, onMove, place],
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
    place(null);
  }, [onMove, place]);

  // Keyboard alternative to dragging: arrows nudge (Shift for larger steps), Home resets.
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
      const origin = latest.current ?? { x: rect.left, y: rect.top };
      const step = event.shiftKey ? NUDGE_LARGE : NUDGE;
      place(clamp({ x: origin.x + direction[0] * step, y: origin.y + direction[1] * step }, rect));
    },
    [dockRef, onMove, place, reset],
  );

  return { position, onPointerDown, onClickCapture, onMoveKeyDown, reset };
}
