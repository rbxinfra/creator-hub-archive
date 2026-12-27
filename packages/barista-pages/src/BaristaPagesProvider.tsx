import type { PropsWithChildren } from 'react';
import { PageFallbacksContext } from './internal/pageFallbacks';
import type { PageFallbacks } from './types/page';

/** Host-wide page fallback defaults, scoped to this React tree for server and client rendering. */
export function BaristaPagesProvider({
  fallback,
  children,
}: PropsWithChildren<{ readonly fallback: PageFallbacks }>) {
  return <PageFallbacksContext.Provider value={fallback}>{children}</PageFallbacksContext.Provider>;
}
