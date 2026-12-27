import React, { createContext, useContext, useMemo } from 'react';
import type { AnalyticsQueryGatewayAPIApi } from '@rbx/client-analytics-query-gateway/v1';
import type { CoreChartActionsProps } from '../charts/AnalyticsChart';
import {
  createAnalyticsQueryGatewayClient,
  type AnalyticsQueryGatewayClientWrapper,
} from '../client/gatewayClient';
import type {
  CoreAnnotationSource,
  CoreBenchmarkRequest,
  CoreBenchmarkResult,
} from '../overlays/chartOverlays';
import type {
  AnalyticsHostDocUrls,
  AnalyticsHostEntityMaps,
  AnalyticsHostLinkProps,
  PendingTranslationFormatter,
  RichTranslationFormatter,
  TranslationDescriptor,
} from '../types/metadata';

// The provider accepts either transport source, or neither for render-only hosts.
export type AnalyticsGatewaySource =
  | {
      readonly queryGatewayClient: AnalyticsQueryGatewayClientWrapper;
      readonly queryGatewayApi?: never;
    }
  | { readonly queryGatewayApi: AnalyticsQueryGatewayAPIApi; readonly queryGatewayClient?: never }
  | { readonly queryGatewayApi?: never; readonly queryGatewayClient?: never };

/** What failed, independent of the error type or the host's reporting service. */
export type AnalyticsHostErrorContext =
  | { readonly scope: 'request' | 'optional-node' | 'comparison' | 'annotation' }
  | {
      readonly scope: 'template';
      readonly stage: 'fetch';
      readonly fetchKind: 'http' | 'network' | 'unknown';
    }
  | {
      readonly scope: 'template';
      readonly stage: 'mapping' | 'hydration' | 'adaptation' | 'render';
    };

export type AnalyticsHostContextValue = {
  readonly queryGatewayClient?: AnalyticsQueryGatewayClientWrapper;
  readonly locale: string;
  readonly isLuobu?: boolean;
  readonly translate: (
    descriptor: TranslationDescriptor,
    params?: Readonly<Record<string, string>>,
  ) => string;
  readonly translateHTML?: RichTranslationFormatter;
  readonly tPendingTranslation?: PendingTranslationFormatter;
  readonly LinkComponent?: React.ComponentType<AnalyticsHostLinkProps>;
  readonly ChartActions?: React.ComponentType<CoreChartActionsProps>;
  readonly entityMaps: AnalyticsHostEntityMaps;
  readonly docUrls?: AnalyticsHostDocUrls;
  readonly queryScopeKey?: unknown;
  /** Resolve the metric, filters and window to a band and/or lines. Callback identity scopes the cached result. */
  readonly fetchBenchmarks?: (
    request: CoreBenchmarkRequest,
    signal?: AbortSignal,
  ) => Promise<CoreBenchmarkResult | null>;
  /** Enabled source IDs are matched by the chart against enabledAnnotationIds. */
  readonly annotationSources?: readonly CoreAnnotationSource[];
  readonly onError?: (error: unknown, context?: AnalyticsHostErrorContext) => void;
};

const EMPTY_STRING_MAP: ReadonlyMap<string, string> = new Map<string, string>();

export const DEFAULT_ENTITY_MAPS: AnalyticsHostEntityMaps = {
  countryNamesMap: EMPTY_STRING_MAP,
  localesMap: EMPTY_STRING_MAP,
  thumbnailUrlsMap: EMPTY_STRING_MAP,
  universeNamesMap: EMPTY_STRING_MAP,
  avatarItemNamesMap: EMPTY_STRING_MAP,
  announcementNamesMap: EMPTY_STRING_MAP,
  developerProductNamesMap: EMPTY_STRING_MAP,
};

const AnalyticsHostContext = createContext<AnalyticsHostContextValue | null>(null);
AnalyticsHostContext.displayName = 'AnalyticsHostContext';

export type AnalyticsHostProviderProps = AnalyticsGatewaySource & {
  readonly locale: string;
  readonly isLuobu?: boolean;
  readonly translate: AnalyticsHostContextValue['translate'];
  readonly translateHTML?: RichTranslationFormatter;
  readonly tPendingTranslation?: PendingTranslationFormatter;
  readonly LinkComponent?: React.ComponentType<AnalyticsHostLinkProps>;
  readonly ChartActions?: AnalyticsHostContextValue['ChartActions'];
  readonly entityMaps?: Partial<AnalyticsHostEntityMaps>;
  readonly docUrls?: AnalyticsHostDocUrls;
  readonly queryScopeKey?: unknown;
  readonly fetchBenchmarks?: AnalyticsHostContextValue['fetchBenchmarks'];
  readonly annotationSources?: readonly CoreAnnotationSource[];
  readonly onError?: AnalyticsHostContextValue['onError'];
  readonly children: React.ReactNode;
};

export const AnalyticsHostProvider: React.FC<AnalyticsHostProviderProps> = ({
  locale,
  isLuobu = false,
  translate,
  translateHTML,
  tPendingTranslation,
  LinkComponent,
  ChartActions,
  entityMaps,
  docUrls,
  queryGatewayApi,
  queryGatewayClient,
  queryScopeKey,
  fetchBenchmarks,
  annotationSources,
  onError,
  children,
}) => {
  const resolvedClient = useMemo(
    () =>
      queryGatewayApi
        ? createAnalyticsQueryGatewayClient({ api: queryGatewayApi })
        : queryGatewayClient,
    [queryGatewayApi, queryGatewayClient],
  );
  const mergedEntityMaps = useMemo<AnalyticsHostEntityMaps>(
    () => ({
      countryNamesMap: entityMaps?.countryNamesMap ?? EMPTY_STRING_MAP,
      localesMap: entityMaps?.localesMap ?? EMPTY_STRING_MAP,
      thumbnailUrlsMap: entityMaps?.thumbnailUrlsMap ?? EMPTY_STRING_MAP,
      universeNamesMap: entityMaps?.universeNamesMap ?? EMPTY_STRING_MAP,
      avatarItemNamesMap: entityMaps?.avatarItemNamesMap ?? EMPTY_STRING_MAP,
      announcementNamesMap: entityMaps?.announcementNamesMap ?? EMPTY_STRING_MAP,
      developerProductNamesMap: entityMaps?.developerProductNamesMap ?? EMPTY_STRING_MAP,
    }),
    [
      entityMaps?.announcementNamesMap,
      entityMaps?.avatarItemNamesMap,
      entityMaps?.countryNamesMap,
      entityMaps?.developerProductNamesMap,
      entityMaps?.localesMap,
      entityMaps?.thumbnailUrlsMap,
      entityMaps?.universeNamesMap,
    ],
  );

  const value = useMemo<AnalyticsHostContextValue>(
    () => ({
      locale,
      isLuobu,
      translate,
      translateHTML,
      tPendingTranslation,
      LinkComponent,
      ChartActions,
      entityMaps: mergedEntityMaps,
      docUrls,
      queryGatewayClient: resolvedClient,
      queryScopeKey,
      fetchBenchmarks,
      annotationSources,
      onError,
    }),
    [
      ChartActions,
      LinkComponent,
      annotationSources,
      docUrls,
      fetchBenchmarks,
      locale,
      isLuobu,
      mergedEntityMaps,
      onError,
      queryScopeKey,
      resolvedClient,
      tPendingTranslation,
      translate,
      translateHTML,
    ],
  );

  return <AnalyticsHostContext.Provider value={value}>{children}</AnalyticsHostContext.Provider>;
};

export type AnalyticsHostEntityMapOverrideProps = {
  readonly entityMaps: Partial<AnalyticsHostEntityMaps>;
  readonly children: React.ReactNode;
};

/**
 * Merges scoped entity-name maps (such as announcement, avatar item, or developer
 * product maps mounted below a page's root `AnalyticsHostProvider`) into the active
 * host context. Renders children unchanged when no parent `AnalyticsHostProvider` exists.
 */
export const AnalyticsHostEntityMapOverride: React.FC<AnalyticsHostEntityMapOverrideProps> = ({
  entityMaps,
  children,
}) => {
  const parentHost = useContext(AnalyticsHostContext);

  const mergedValue = useMemo<AnalyticsHostContextValue | null>(() => {
    if (!parentHost) {
      return null;
    }
    return {
      ...parentHost,
      entityMaps: {
        countryNamesMap: entityMaps.countryNamesMap ?? parentHost.entityMaps.countryNamesMap,
        localesMap: entityMaps.localesMap ?? parentHost.entityMaps.localesMap,
        thumbnailUrlsMap: entityMaps.thumbnailUrlsMap ?? parentHost.entityMaps.thumbnailUrlsMap,
        universeNamesMap: entityMaps.universeNamesMap ?? parentHost.entityMaps.universeNamesMap,
        avatarItemNamesMap:
          entityMaps.avatarItemNamesMap ?? parentHost.entityMaps.avatarItemNamesMap,
        announcementNamesMap:
          entityMaps.announcementNamesMap ?? parentHost.entityMaps.announcementNamesMap,
        developerProductNamesMap:
          entityMaps.developerProductNamesMap ?? parentHost.entityMaps.developerProductNamesMap,
      },
    };
  }, [
    entityMaps.announcementNamesMap,
    entityMaps.avatarItemNamesMap,
    entityMaps.countryNamesMap,
    entityMaps.developerProductNamesMap,
    entityMaps.localesMap,
    entityMaps.thumbnailUrlsMap,
    entityMaps.universeNamesMap,
    parentHost,
  ]);

  if (!mergedValue) {
    return <>{children}</>;
  }

  return (
    <AnalyticsHostContext.Provider value={mergedValue}>{children}</AnalyticsHostContext.Provider>
  );
};

export const useOptionalAnalyticsHost = (): AnalyticsHostContextValue | null =>
  useContext(AnalyticsHostContext);

/** A registered-translation-only host still owns its locale and interpolation.
 * Standalone charts without a host may use their own display fallback. */
export const useHostPendingTranslation = (): PendingTranslationFormatter | undefined => {
  const host = useOptionalAnalyticsHost();
  return useMemo<PendingTranslationFormatter | undefined>(
    () =>
      host?.tPendingTranslation ??
      (host
        ? (_english, _description, descriptor, params) => host.translate(descriptor, params)
        : undefined),
    [host],
  );
};

export const useAnalyticsHost = (): AnalyticsHostContextValue => {
  const host = useContext(AnalyticsHostContext);
  if (!host) {
    throw new Error('useAnalyticsHost must be used within AnalyticsHostProvider');
  }
  return host;
};
