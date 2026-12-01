import type { FC } from 'react';
import React, { createContext, useMemo, useContext, useLayoutEffect, useRef } from 'react';
import type { TTag } from '../core/types';
import type UnifiedLogger from '../core/UnifiedLogger';
import type TaggableEvent from '../event/TaggableEvent';
import WebVitalsEvent from '../event/WebVitalsEvent';

/** A page's performance and reliability tier, P0 the highest. */
export type PagePriority = 'P0' | 'P1' | 'P2';

// PageLoggerConfig is exposed to the client. Do not add sensitive internal business info.
export type PageLoggerConfig = {
  tags?: TTag[];
  rosId?: number;
  /** The page's tier; unset is P2. The provider doesn't send it with events. */
  priority?: PagePriority;
};

export type PageContext = {
  tags: TTag[];
  rosId: number | undefined;
  path: string | undefined;
  // Current router URL and readiness, supplied once by the host provider.
  url?: string;
  isReady?: boolean;
};

export type UnifiedLoggerProviderState = {
  unifiedLogger: UnifiedLogger;
  pageContext: PageContext;
};

type Props = React.PropsWithChildren<{
  unifiedLogger: UnifiedLogger;
  pageLoggerConfig?: PageLoggerConfig;
  path?: string;
  url?: string;
  isReady?: boolean;
  // Resolves pageload's path when it fires, before the new route renders and updates `path`.
  // Returning undefined omits path rather than attributing the view to the previous page.
  getPageLoadPath?: () => string | undefined;
}>;

const UnifiedLoggerProviderContext = createContext<UnifiedLoggerProviderState | null>(null);

const emptyTags: TTag[] = [];
const eventTypes = [
  'pageload',
  'click',
  'impression',
  'hover',
  'webvitals',
  'apivitals',
  'formvitals',
  'error',
  'session',
] as const;
// These document-load metrics may be emitted after navigation but still belong to the initial page.
const coreWebVitalsMetricNames = new Set(['TTFB', 'FCP', 'LCP', 'FID', 'CLS', 'INP']);

const isCoreWebVitalsEvent = (event: TaggableEvent): boolean => {
  const metricName = event.parameters?.metricName;
  return (
    event.eventType === 'webvitals' &&
    metricName !== undefined &&
    coreWebVitalsMetricNames.has(metricName)
  );
};

export const UnifiedLoggerProvider: FC<Props> = ({
  children,
  unifiedLogger,
  pageLoggerConfig,
  path,
  url,
  isReady = true,
  getPageLoadPath,
}) => {
  const tags = pageLoggerConfig?.tags ?? emptyTags;
  const rosId = pageLoggerConfig?.rosId;
  const pageContext = useMemo<PageContext>(
    () => ({ tags, rosId, path, url, isReady }),
    [tags, rosId, path, url, isReady],
  );
  const initialPageContextRef = useRef(pageContext);
  const pageContextRef = useRef(pageContext);
  const getPageLoadPathRef = useRef(getPageLoadPath);

  useLayoutEffect(() => {
    getPageLoadPathRef.current = getPageLoadPath;
  }, [getPageLoadPath]);

  useLayoutEffect(() => {
    pageContextRef.current = pageContext;
    if (initialPageContextRef.current.path === undefined && pageContext.path !== undefined) {
      initialPageContextRef.current = {
        ...initialPageContextRef.current,
        path: pageContext.path,
      };
    }
  }, [pageContext]);

  useLayoutEffect(() => {
    const addPageContext = (event: TaggableEvent) => {
      // Explicit attribution was applied at construction, including after provider teardown.
      if (event instanceof WebVitalsEvent && event.pageContext !== undefined) {
        return;
      }
      const eventPageContext = isCoreWebVitalsEvent(event)
        ? initialPageContextRef.current
        : pageContextRef.current;
      const eventPath =
        event.eventType === 'pageload' && getPageLoadPathRef.current
          ? getPageLoadPathRef.current()
          : eventPageContext.path;
      if (eventPath !== undefined) {
        event.parameters = { ...event.parameters, path: eventPath };
      }
      eventPageContext.tags.forEach((tag) => event.addTag(tag));
      if (eventPageContext.rosId !== undefined) {
        event.addTag(`owner: ${eventPageContext.rosId}`);
      }
    };

    eventTypes.forEach((eventType) => {
      unifiedLogger.events.on(eventType, addPageContext);
    });

    return () => {
      eventTypes.forEach((eventType) => {
        unifiedLogger.events.off(eventType, addPageContext);
      });
    };
  }, [unifiedLogger]);

  const state = useMemo<UnifiedLoggerProviderState>(
    () => ({ unifiedLogger, pageContext }),
    [unifiedLogger, pageContext],
  );

  return (
    <UnifiedLoggerProviderContext.Provider value={state}>
      {children}
    </UnifiedLoggerProviderContext.Provider>
  );
};

export function useUnifiedLoggerProvider(): UnifiedLoggerProviderState {
  const context = useContext(UnifiedLoggerProviderContext);
  if (context === null) {
    throw new Error('useUnifiedLoggerProvider must be used within a UnifiedLoggerProvider');
  }
  return context;
}

/**
 * Non-throwing variant of {@link useUnifiedLoggerProvider}: returns `null` when no provider is
 * mounted instead of throwing. Use this when a component can run in a host that may not supply a
 * provider (e.g. a shared package rendered inside Studio) and can fall back to its own logger.
 */
export function useOptionalUnifiedLoggerProvider(): UnifiedLoggerProviderState | null {
  return useContext(UnifiedLoggerProviderContext);
}
