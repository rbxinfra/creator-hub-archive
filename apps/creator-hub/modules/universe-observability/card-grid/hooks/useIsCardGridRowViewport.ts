import { useSyncExternalStore } from 'react';

/**
 * Matches the `large:` breakpoint the card grid switches to two per row at. Below it every card is
 * full width and rows do not exist, so nothing offers to resize them.
 */
const CARD_ROW_VIEWPORT_MEDIA_QUERY = '(min-width: 1141px)';

const subscribe = (onStoreChange: () => void): (() => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mediaQueryList = window.matchMedia(CARD_ROW_VIEWPORT_MEDIA_QUERY);
  mediaQueryList.addEventListener('change', onStoreChange);
  return () => mediaQueryList.removeEventListener('change', onStoreChange);
};

const getSnapshot = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(CARD_ROW_VIEWPORT_MEDIA_QUERY).matches;
};

const getServerSnapshot = (): boolean => false;

/** True when the viewport is wide enough for cards to share rows. */
const useIsCardGridRowViewport = (): boolean =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

export default useIsCardGridRowViewport;
