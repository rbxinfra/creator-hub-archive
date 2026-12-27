import { useEffect, useMemo, useRef } from 'react';
import { hashKey, useQuery } from '@tanstack/react-query';
import {
  useAnalyticsHost,
  type AnalyticsHostErrorContext,
} from '../core/host/AnalyticsHostProvider';
import {
  getResponseStatusFromError,
  isAnalyticsAbortError,
  isAnalyticsFetchError,
} from '../core/query/queryPolicy';
import { getQuerySourceId } from '../core/query/querySourceId';
import { adaptConfigDrivenFormTemplate } from './adaptConfigDrivenFormTemplate';
import { useAnalyticsSduiTemplateContext } from './AnalyticsSduiTemplateProvider';
import { isRecord } from './wireValidation';

const ANALYTICS_SDUI_TEMPLATE_STALE_TIME_MS = 5 * 60 * 1000;
type TemplateStage = Extract<AnalyticsHostErrorContext, { scope: 'template' }>['stage'];

const classifyFetchError = (error: unknown) => {
  const status =
    isRecord(error) && typeof error.status === 'number'
      ? error.status
      : getResponseStatusFromError(error);
  if (status !== undefined && Number.isInteger(status) && status >= 100 && status < 600) {
    return {
      fetchKind: 'http',
      transient: status === 408 || status === 429 || status >= 500,
    } as const;
  }
  // Native fetch rejects network failures with TypeError; generated clients wrap them.
  if (status === undefined && (error instanceof TypeError || isAnalyticsFetchError(error))) {
    return { fetchKind: 'network', transient: true } as const;
  }
  return { fetchKind: 'unknown', transient: false } as const;
};

// Protobuf JSON uses DISPLAY_LOCATION_SANDBOX for the Sandbox request.
const locationKey = (name: string) => name.toUpperCase().replace(/^DISPLAY_LOCATION_/, '');

const resolveLayoutTemplate = (
  response: unknown,
  displayLocation: string,
  templateKey: string,
): unknown => {
  if (
    !isRecord(response) ||
    !isRecord(response.templates) ||
    !Array.isArray(response.componentMappings)
  ) {
    throw new Error('Invalid analytics templates response');
  }
  const matches = response.componentMappings
    .filter(isRecord)
    .filter(
      (mapping) =>
        typeof mapping.displayLocation === 'string' &&
        locationKey(mapping.displayLocation) === locationKey(displayLocation),
    )
    .flatMap(({ robloxComponentToTemplateId }) =>
      isRecord(robloxComponentToTemplateId) ? Object.entries(robloxComponentToTemplateId) : [],
    )
    // Mappings can use lowerCamelCase or the PascalCase component name used by pages.
    .filter(([component]) => component.toLowerCase() === templateKey.toLowerCase());
  const id = matches[0]?.[1];
  const entry =
    typeof id === 'string' && id && Object.hasOwn(response.templates, id)
      ? response.templates[id]
      : undefined;
  if (
    matches.length !== 1 ||
    !isRecord(entry) ||
    !entry.template ||
    (entry.robloxComponent !== undefined &&
      (typeof entry.robloxComponent !== 'string' ||
        entry.robloxComponent.toLowerCase() !== templateKey.toLowerCase()))
  ) {
    throw new Error('Expected one mapped analytics template');
  }
  return entry.template;
};

export const useAnalyticsTemplate = (templateKey: string) => {
  const { locale, queryScopeKey, onError } = useAnalyticsHost();
  const { source, defaultHidePageTitle } = useAnalyticsSduiTemplateContext();
  const { displayLocation, resource, fetchTemplates } = source;
  if (!templateKey.trim() || !displayLocation.trim()) {
    throw new Error('AnalyticsSDUI requires a template key and display location');
  }
  // The endpoint returns all mappings for this location, account and environment.
  const queryKey = [
    'analytics-sdui-template',
    getQuerySourceId(fetchTemplates),
    queryScopeKey,
    displayLocation,
    locale,
  ];
  const { data, dataUpdatedAt, isPending, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      // Start both loads together. A chunk-load TypeError isn't a transport failure.
      const runtime = import('@rbx/sdui').catch(() => undefined);
      let response: unknown;
      try {
        response = await fetchTemplates({ displayLocation, locale, signal });
      } catch (error) {
        if (signal.aborted || isAnalyticsAbortError(error)) {
          throw error;
        }
        const { fetchKind, transient } = classifyFetchError(error);
        const failure = new Error('Analytics template fetch failed');
        onError?.(failure, { scope: 'template', stage: 'fetch', fetchKind });
        // Query retains its last successful data on rejection. Replace it on definitive
        // failures so even a subsequent network error cannot revive a revoked draft.
        if (transient) {
          throw failure;
        }
        return null;
      }
      const hydrator = await runtime;
      signal.throwIfAborted();
      if (!hydrator) {
        const failure = new Error('Analytics template hydration failed');
        onError?.(failure, { scope: 'template', stage: 'hydration' });
        return null;
      }
      return { response, hydrateAnalyticsTemplate: hydrator.hydrateAnalyticsTemplate };
    },
    placeholderData: undefined,
    retry: false,
    staleTime: ({ state }) => (state.data === null ? 0 : ANALYTICS_SDUI_TEMPLATE_STALE_TIME_MS),
    enabled: !resource.isLoading && resource.id > 0,
  });

  const selection = useMemo(() => {
    if (!data) {
      return undefined;
    }
    let stage: TemplateStage = 'mapping';
    try {
      const layout = resolveLayoutTemplate(data.response, displayLocation, templateKey);
      stage = 'hydration';
      const hydrated = data.hydrateAnalyticsTemplate(layout);
      stage = 'adaptation';
      return { document: adaptConfigDrivenFormTemplate(hydrated) };
    } catch (error) {
      return isAnalyticsAbortError(error) ? undefined : { stage };
    }
  }, [data, displayLocation, templateKey]);

  const reported = useRef<typeof selection>(undefined);
  useEffect(() => {
    if (selection?.stage && onError && reported.current !== selection) {
      reported.current = selection;
      onError(new Error(`Analytics template ${selection.stage} failed`), {
        scope: 'template',
        stage: selection.stage,
      });
    }
  }, [onError, selection]);

  return {
    source,
    defaultHidePageTitle,
    documentKey: hashKey([...queryKey, templateKey]),
    document: selection?.document,
    dataUpdatedAt,
    isPending,
    isFetching,
    refetch,
  };
};
