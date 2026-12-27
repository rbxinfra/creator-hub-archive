import React, { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import type { AnalyticsSurfaceBinding } from '../core/state/AnalyticsSurfaceStateScope';
import type { AnalyticsChartResource } from '../core/types/protocol';

/** The host supplies the authenticated transport and current resource, never a catalog. */
export type AnalyticsTemplateSource = {
  readonly displayLocation: string;
  /**
   * Resolve with the raw templates response. Reject HTTP failures with numeric `status`
   * or `response.status`, network failures with TypeError or FetchError, and cancellation
   * with AbortError. Network failures, 408, 429 and 5xx preserve the last good layout on
   * refresh. Other failures (including plain Error) clear it; aborts are ignored.
   */
  readonly fetchTemplates: (params: {
    displayLocation: string;
    locale: string;
    signal: AbortSignal;
  }) => Promise<unknown>;
  readonly resource: AnalyticsChartResource;
  readonly refreshResource: () => void;
  readonly Loading: React.ComponentType;
  readonly LoadError: React.ComponentType<{ onRetry: () => void }>;
};

type TemplateContextValue = {
  readonly source: AnalyticsTemplateSource;
  readonly urlState?: AnalyticsSurfaceBinding;
  /** For shells that already render a heading. An individual template can override this. */
  readonly defaultHidePageTitle?: boolean;
};

const TemplateContext = createContext<TemplateContextValue | null>(null);

export function AnalyticsSduiTemplateProvider({
  source,
  urlState,
  defaultHidePageTitle,
  children,
}: PropsWithChildren<TemplateContextValue>) {
  const value = useMemo(
    () => ({ source, defaultHidePageTitle, urlState }),
    [source, defaultHidePageTitle, urlState],
  );
  return <TemplateContext.Provider value={value}>{children}</TemplateContext.Provider>;
}

export function useOptionalTemplateUrlState() {
  return useContext(TemplateContext)?.urlState;
}

export function useAnalyticsSduiTemplateContext() {
  const context = useContext(TemplateContext);
  if (!context) {
    throw new Error('AnalyticsSDUI templateKey requires an AnalyticsSduiTemplateProvider');
  }
  return context;
}
