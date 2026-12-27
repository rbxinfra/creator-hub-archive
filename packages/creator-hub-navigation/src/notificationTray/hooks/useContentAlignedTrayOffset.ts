import { useCallback, useLayoutEffect, useState } from 'react';
import { MAIN_CONTENT_ELEMENT_ID } from '../../layout/constants';

/**
 * Viewport `right` offset so a body-portalled, `position: fixed` tray lines up with
 * `MAIN_CONTENT_ELEMENT_ID`. The tray's own margin is the gutter.
 *
 * Returns 0 when disabled, unmeasured, or the content already reaches the viewport edge.
 */
const useContentAlignedTrayOffset = (enabled: boolean): number => {
  const [offset, setOffset] = useState(0);

  const measure = useCallback(() => {
    const mainContent = document.getElementById(MAIN_CONTENT_ELEMENT_ID);
    if (!mainContent) {
      setOffset(0);
      return;
    }
    setOffset(Math.max(0, window.innerWidth - mainContent.getBoundingClientRect().right));
  }, []);

  // Layout effect: measure before paint, and again whenever the tray opens.
  useLayoutEffect(() => {
    if (!enabled) {
      return undefined;
    }
    // oxlint-disable-next-line react/set-state-in-effect -- a position can only be read back from the DOM after layout, so it cannot be derived during render.
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [enabled, measure]);

  return enabled ? offset : 0;
};

export default useContentAlignedTrayOffset;
