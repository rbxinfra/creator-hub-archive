import { useSyncExternalStore } from 'react';
import { getMediaQueryList } from '../utils/useMediaQuery';
import type { ChartColorMode } from './chartTheme';

const DarkThemeClass = 'color-mode-dark';
const LightThemeClass = 'color-mode-light';
const ThemeClasses = [DarkThemeClass, LightThemeClass, 'color-mode-system'];
const PrefersDarkQuery = '(prefers-color-scheme: dark)';

/**
 * Resolves the theme the same way as Foundation's `useCurrentTheme`: an explicit theme class on
 * `<body>` wins over one on `<html>`, and `system-theme` (or no class) follows the OS setting.
 */
const readColorMode = (): ChartColorMode => {
  const themedElement = [document.body, document.documentElement].find((element) =>
    ThemeClasses.some((themeClass) => element.classList.contains(themeClass)),
  );
  if (themedElement?.classList.contains(DarkThemeClass)) {
    return 'dark';
  }
  if (themedElement?.classList.contains(LightThemeClass)) {
    return 'light';
  }
  return getMediaQueryList(PrefersDarkQuery)?.matches ? 'dark' : 'light';
};

const listeners = new Set<() => void>();
let stopObserving: (() => void) | undefined;
// Kept current while observing, so the many hooks reading the mode skip the class checks.
let observedColorMode: ChartColorMode | undefined;

const handleThemeChange = () => {
  const colorMode = readColorMode();
  if (colorMode !== observedColorMode) {
    observedColorMode = colorMode;
    listeners.forEach((listener) => listener());
  }
};

const startObserving = (): (() => void) => {
  observedColorMode = readColorMode();

  const observer = new MutationObserver(handleThemeChange);
  const observerOptions = { attributes: true, attributeFilter: ['class'] };
  observer.observe(document.documentElement, observerOptions);
  observer.observe(document.body, observerOptions);

  const mediaQueryList = getMediaQueryList(PrefersDarkQuery);
  mediaQueryList?.addEventListener('change', handleThemeChange);

  return () => {
    observer.disconnect();
    mediaQueryList?.removeEventListener('change', handleThemeChange);
    observedColorMode = undefined;
  };
};

// Every chart option hook reads the mode, so all of them share one observer.
const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  stopObserving ??= startObserving();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopObserving?.();
      stopObserving = undefined;
    }
  };
};

const getSnapshot = (): ChartColorMode => observedColorMode ?? readColorMode();

const getServerSnapshot = (): ChartColorMode => 'light';

/**
 * The Foundation color mode of the document. Unlike Foundation's `useCurrentTheme`, this reads the
 * theme classes during render, so charts mounted on a dark page never draw a light frame first.
 */
const useChartColorMode = (): ChartColorMode =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

export default useChartColorMode;
