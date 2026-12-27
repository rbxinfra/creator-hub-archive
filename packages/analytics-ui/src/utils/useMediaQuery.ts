import { useCallback, useSyncExternalStore } from 'react';

/** Must match the `screens` of `@rbx/foundation-tailwind`, so JS and `medium:` classes agree. */
const BreakpointWidthPx = {
  Small: 361,
  Medium: 601,
  Large: 1141,
  XLarge: 1521,
} as const;

type Breakpoint = keyof typeof BreakpointWidthPx;

// Keeps the widths either side of a breakpoint disjoint, so exactly one of up/down matches.
const BelowBreakpointOffsetPx = 0.05;

/** Viewports at least as wide as the breakpoint. */
export const breakpointUp = (breakpoint: Breakpoint): string =>
  `(min-width: ${BreakpointWidthPx[breakpoint]}px)`;

/** Viewports narrower than the breakpoint. */
export const breakpointDown = (breakpoint: Breakpoint): string =>
  `(max-width: ${BreakpointWidthPx[breakpoint] - BelowBreakpointOffsetPx}px)`;

const mediaQueryLists = new Map<string, MediaQueryList>();

/**
 * One shared `MediaQueryList` per query, so renders read `matches` instead of parsing the query
 * again. Returns undefined where `matchMedia` is unavailable, such as in jsdom.
 */
export const getMediaQueryList = (query: string): MediaQueryList | undefined => {
  if (typeof window.matchMedia !== 'function') {
    return undefined;
  }
  let mediaQueryList = mediaQueryLists.get(query);
  if (!mediaQueryList) {
    mediaQueryList = window.matchMedia(query);
    mediaQueryLists.set(query, mediaQueryList);
  }
  return mediaQueryList;
};

const getServerSnapshot = (): boolean => false;

const useMediaQuery = (query: string): boolean => {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mediaQueryList = getMediaQueryList(query);
      mediaQueryList?.addEventListener('change', onChange);
      return () => {
        mediaQueryList?.removeEventListener('change', onChange);
      };
    },
    [query],
  );
  const getSnapshot = useCallback(() => getMediaQueryList(query)?.matches ?? false, [query]);
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
};

export default useMediaQuery;
