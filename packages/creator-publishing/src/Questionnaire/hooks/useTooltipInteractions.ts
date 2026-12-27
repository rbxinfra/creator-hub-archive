import type { MouseEvent, PointerEvent } from 'react';
import { useCallback, useRef, useState } from 'react';

/** Adds touch activation and Safari 12 mouse events to Foundation's pointer-based tooltip. */
function useTooltipInteractions() {
  const [isOpen, setIsOpen] = useState(false);
  const isTouchPressRef = useRef(false);

  const onPointerDown = useCallback((event: PointerEvent<HTMLElement>) => {
    isTouchPressRef.current = event.pointerType === 'touch';
    if (isTouchPressRef.current) {
      // Prevent focus and Radix's close-on-press from undoing the touch toggle.
      event.preventDefault();
      setIsOpen((open) => !open);
    }
  }, []);

  const onTouchStart = useCallback(() => {
    if (typeof window.PointerEvent === 'undefined') {
      // Safari 12 emits touch events only. Don't toggle twice in browsers emitting both.
      isTouchPressRef.current = true;
      setIsOpen((open) => !open);
    }
  }, []);

  const onMouseEnter = useCallback(() => {
    if (typeof window.PointerEvent === 'undefined' && !isTouchPressRef.current) {
      setIsOpen(true);
    }
  }, []);

  const onMouseLeave = useCallback(() => {
    if (typeof window.PointerEvent === 'undefined' && !isTouchPressRef.current) {
      setIsOpen(false);
    }
  }, []);

  const onMouseDown = useCallback((event: MouseEvent<HTMLElement>) => {
    // Legacy touch can synthesize mouse/focus/click events. Prevent the focus from undoing the toggle
    // without relying on preventDefault in React's passive touchstart listener.
    if (isTouchPressRef.current) {
      event.preventDefault();
    }
  }, []);

  const onClick = useCallback((event: MouseEvent<HTMLElement>) => {
    if (isTouchPressRef.current) {
      event.preventDefault();
    }
    isTouchPressRef.current = false;
  }, []);

  const onKeyDown = useCallback(() => {
    // A prevented touch need not produce a click; don't suppress the next keyboard activation.
    isTouchPressRef.current = false;
  }, []);

  return {
    tooltipProps: { open: isOpen, onOpenChange: setIsOpen },
    triggerProps: {
      onPointerDown,
      onTouchStart,
      onMouseEnter,
      onMouseLeave,
      onMouseDown,
      onClick,
      onKeyDown,
    },
  };
}

export default useTooltipInteractions;
