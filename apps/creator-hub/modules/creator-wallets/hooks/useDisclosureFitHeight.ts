import { type RefObject, useEffect, useState } from 'react';
import { SCROLL_CONTAINER_ID } from '@modules/creator-hub-layout/CreatorHubLayoutInner';
import { AirwallexDisclosureId } from '../components/AirwallexDisclosure';

/**
 * Height that lets `ref` fill the visible page down to the Airwallex disclosure, so the site footer
 * starts below the fold. `undefined` while disabled, before the first measurement, or when the page
 * has no layout scroll container or disclosure. Re-measures only when the window, scroll container or
 * disclosure resizes, so content added above `ref` inside the scroll container needs observing too.
 */
export function useDisclosureFitHeight(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const element = ref.current;
    const scroller = document.getElementById(SCROLL_CONTAINER_ID);
    const disclosure = document.getElementById(AirwallexDisclosureId);
    if (!enabled || !element || !scroller || !disclosure) {
      return undefined;
    }
    const measure = () => {
      const scrollerRect = scroller.getBoundingClientRect();
      // Mobile browsers lay the 100vh layout out beneath their toolbars; innerHeight is what's visible.
      // Measured as if the window weren't scrolled, since this doesn't re-measure on window scroll.
      const visibleHeight = Math.min(
        scroller.clientHeight,
        window.innerHeight - (scrollerRect.top + window.scrollY),
      );
      const offset = element.getBoundingClientRect().top - scrollerRect.top + scroller.scrollTop;
      setHeight(Math.round(visibleHeight - offset - disclosure.getBoundingClientRect().height));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    observer.observe(disclosure);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [enabled, ref]);

  return enabled ? height : undefined;
}
