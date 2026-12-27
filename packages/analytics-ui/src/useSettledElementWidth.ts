import type { RefObject } from 'react';
import { useEffect, useState } from 'react';

/**
 * How long an element's width has to hold still before it is reported again. Charts wait out the
 * same pause before they reflow, so a table and a chart resized together settle together.
 */
export const SETTLED_ELEMENT_WIDTH_DELAY_MS = 100;

type MeasureElementWidth<TElement extends HTMLElement> = (
  element: TElement,
  entry: ResizeObserverEntry | undefined,
) => number | undefined;

/**
 * An element's width, reported as soon as it is first known and then again once it stops
 * changing. Laying a table out means measuring its text, so a resize in progress — a card dragged
 * wider, a window dragged narrower — is waited out rather than laid out on every frame of it.
 *
 * `measure` should be stable: it is read when the element mounts, like the element itself.
 */
const useSettledElementWidth = <TElement extends HTMLElement>(
  elementRef: RefObject<TElement | null>,
  measure: MeasureElementWidth<TElement>,
): number | undefined => {
  const [width, setWidth] = useState<number>();

  useEffect(() => {
    const element = elementRef.current;
    if (!element) {
      return undefined;
    }
    let settledWidth = measure(element, undefined);
    setWidth(settledWidth);
    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    let settleTimeout: ReturnType<typeof setTimeout> | undefined;
    const resizeObserver = new ResizeObserver((entries) => {
      const nextWidth = measure(element, entries[0]);
      clearTimeout(settleTimeout);
      if (nextWidth === settledWidth) {
        return;
      }
      const settle = () => {
        settledWidth = nextWidth;
        setWidth(nextWidth);
      };
      // Until the width is first known there is no layout to keep, so it applies at once.
      if (settledWidth === undefined) {
        settle();
        return;
      }
      settleTimeout = setTimeout(settle, SETTLED_ELEMENT_WIDTH_DELAY_MS);
    });
    resizeObserver.observe(element);
    return () => {
      clearTimeout(settleTimeout);
      resizeObserver.disconnect();
    };
  }, [elementRef, measure]);

  return width;
};

export default useSettledElementWidth;
