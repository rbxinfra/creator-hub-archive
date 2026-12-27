import { useCallback, useEffect, useRef } from 'react';
import type { MatchDetailsPanelNavigation } from '../components/matchPanelTypes';

type TDirection = 'previous' | 'next';

/**
 * Browsers move focus to the page when the focused button becomes disabled, so reaching the first
 * or last match would leave keyboard users nowhere. This moves focus to the opposite button then.
 */
const useMatchNavigationFocus = (navigation: MatchDetailsPanelNavigation | undefined) => {
  const previousButtonRef = useRef<HTMLButtonElement>(null);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const lastDirectionRef = useRef<TDirection | null>(null);
  const canGoPrevious = navigation?.canGoPrevious ?? false;
  const canGoNext = navigation?.canGoNext ?? false;

  // Runs after every render so a click's direction only applies to the render it caused
  useEffect(() => {
    const direction = lastDirectionRef.current;
    lastDirectionRef.current = null;
    if (direction === 'next' && !canGoNext) {
      previousButtonRef.current?.focus();
    } else if (direction === 'previous' && !canGoPrevious) {
      nextButtonRef.current?.focus();
    }
  });

  const onPrevious = useCallback(() => {
    lastDirectionRef.current = 'previous';
    navigation?.onPrevious();
  }, [navigation]);

  const onNext = useCallback(() => {
    lastDirectionRef.current = 'next';
    navigation?.onNext();
  }, [navigation]);

  return { previousButtonRef, nextButtonRef, onPrevious, onNext };
};

export default useMatchNavigationFocus;
