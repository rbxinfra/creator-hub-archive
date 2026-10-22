import { useCallback, useSyncExternalStore } from 'react';

/**
 * Below Foundation's `medium` screen (601px): phone-width layouts. Matches the `medium:` Tailwind
 * prefix, for the few layouts that render different components rather than different styles.
 */
export const BELOW_MEDIUM_VIEWPORT_QUERY = '(max-width: 600px)';

const getMediaQueryList = (): MediaQueryList | null =>
  typeof window === 'undefined' || typeof window.matchMedia !== 'function'
    ? null
    : window.matchMedia(BELOW_MEDIUM_VIEWPORT_QUERY);

/**
 * Whether the viewport is phone-width. The first client render already returns the real value, so
 * components can derive initial state from it.
 */
function useIsBelowMediumViewport(): boolean {
  const subscribe = useCallback((onChange: () => void) => {
    const mediaQueryList = getMediaQueryList();
    if (!mediaQueryList) {
      return () => undefined;
    }
    // Safari < 14 (including Safari 12 Studio WebViews) only supports the deprecated listener API.
    if (typeof mediaQueryList.addEventListener === 'function') {
      mediaQueryList.addEventListener('change', onChange);
      return () => mediaQueryList.removeEventListener('change', onChange);
    }
    // oxlint-disable-next-line typescript/no-deprecated -- the only API in older WebViews
    mediaQueryList.addListener(onChange);
    // oxlint-disable-next-line typescript/no-deprecated -- the only API in older WebViews
    return () => mediaQueryList.removeListener(onChange);
  }, []);

  return useSyncExternalStore(
    subscribe,
    () => getMediaQueryList()?.matches ?? false,
    () => false,
  );
}

export default useIsBelowMediumViewport;
