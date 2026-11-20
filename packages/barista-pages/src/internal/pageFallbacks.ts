import { createContext, useContext, useMemo } from 'react';
import type { PageFallbacks } from '../types/page';

export const PageFallbacksContext = createContext<PageFallbacks | undefined>(undefined);

const FallbackSlots = [
  'loading',
  'paused',
  'accessError',
  'requiredError',
  'forbidden',
  'notFound',
] as const;

/** Resolve the full map before scope/state/access/request hooks can mount. */
export function validatePageFallbacks(
  fallback: Partial<PageFallbacks>,
): asserts fallback is PageFallbacks {
  for (const slot of FallbackSlots) {
    if (fallback[slot] === undefined) {
      throw new Error(`Missing page fallback: ${slot}`);
    }
  }
}

export function usePageFallbacks(overrides: Partial<PageFallbacks>): PageFallbacks {
  const defaults = useContext(PageFallbacksContext);
  return useMemo(() => {
    const resolved = { ...defaults, ...overrides };
    validatePageFallbacks(resolved);
    return resolved;
  }, [defaults, overrides]);
}
