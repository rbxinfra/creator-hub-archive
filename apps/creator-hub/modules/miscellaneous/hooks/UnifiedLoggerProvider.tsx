import type { FC, PropsWithChildren } from 'react';
import { useMemo } from 'react';
import Router, { useRouter } from 'next/router';
import type { UnifiedLogger } from '@rbx/unified-logger';
import type { PageLoggerConfig } from '@rbx/unified-logger/react';
import {
  UnifiedLoggerProvider as BaseUnifiedLoggerProvider,
  useUnifiedLoggerProvider,
} from '@rbx/unified-logger/react';
import defaultUnifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';

export { useUnifiedLoggerProvider };
export type { PageContext, UnifiedLoggerProviderState } from '@rbx/unified-logger/react';

// The base path's root is served without a trailing slash, while its asPath is `/`.
const trimTrailingSlash = (pathname: string) => pathname.replace(/\/+$/, '');

// Reads the live router: Next updates it right after pushState, before the new route renders, but
// on popstate only once the destination route has loaded.
const getPageLoadPath = () => {
  const { pathname, asPath, basePath, isReady } = Router;
  const routerPathname = new URL(`${basePath}${asPath}`, window.location.origin).pathname;
  // Until hydration, a dynamic route's asPath is its template, and the URL can't have changed yet.
  if (
    isReady &&
    trimTrailingSlash(routerPathname) !== trimTrailingSlash(window.location.pathname)
  ) {
    return undefined;
  }
  return `${window.location.origin}${pathname}`;
};

type Props = PropsWithChildren<{
  unifiedLogger?: UnifiedLogger;
  pageLoggerConfig?: PageLoggerConfig;
}>;

export const UnifiedLoggerProvider: FC<Props> = ({ children, unifiedLogger, pageLoggerConfig }) => {
  const logger = unifiedLogger ?? defaultUnifiedLoggerClient;
  const { pathname, asPath, basePath, isReady } = useRouter();
  const path = useMemo(() => {
    if (!pathname || typeof window === 'undefined') {
      return undefined;
    }
    return `${window.location.origin}${pathname}`;
  }, [pathname]);

  return (
    <BaseUnifiedLoggerProvider
      unifiedLogger={logger}
      pageLoggerConfig={pageLoggerConfig}
      path={path}
      url={`${basePath}${asPath}`}
      isReady={isReady}
      getPageLoadPath={getPageLoadPath}>
      {children}
    </BaseUnifiedLoggerProvider>
  );
};
