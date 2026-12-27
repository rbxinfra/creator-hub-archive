import type { FC } from 'react';
import React, { createContext, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Annotation } from '@rbx/client-analytics-annotations-api/v1';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import type {
  getAnnotationsRequest,
  TGenericAnnotationType,
} from '@modules/clients/analytics/annotations/annotations';
import { universeAnnotationsClient } from '@modules/clients/analytics/annotations/universeAnnotations';
import type {
  AnnotationCacheOptions,
  AnnotationsClientProviderState,
} from '../../types/AnnotationsClientProviderState';
import { fetchSharedAnalyticsQuery } from '../../utils/fetchSharedAnalyticsQuery';
import { hydrateAnnotations } from './universeAnnotationEvents';

export { hydrateAdsActivityAnnotations } from './universeAnnotationEvents';

export type UniverseAnnotationsClientProviderState = AnnotationsClientProviderState;

export const UniverseAnnotationsClientContext =
  createContext<UniverseAnnotationsClientProviderState | null>(null);

const hydrateClientAnnotations = (
  annotations: Annotation[],
  annotationType: TGenericAnnotationType,
  translate: TranslationKeyToFormattedText,
) =>
  hydrateAnnotations(
    annotations,
    annotationType,
    translate,
    universeAnnotationsClient.getIconThumbnails,
  );

const getAnnotationKey = ({
  annotationType,
  resource,
  placeId,
  rootPlaceId,
  funnelName,
  startUtc,
  endUtc,
}: getAnnotationsRequest) =>
  [
    'annotations',
    'getAnnotations',
    annotationType,
    resource.type,
    resource.id,
    placeId ?? null,
    rootPlaceId ?? null,
    funnelName ?? null,
    startUtc.toISOString(),
    endUtc.toISOString(),
  ] as const;

export const UniverseAnnotationsClientProvider: FC<React.PropsWithChildren> = ({ children }) => {
  const queryClient = useQueryClient();
  const value = useMemo(
    () => ({
      annotationsClient: {
        ...universeAnnotationsClient,
        // The version picker uses the original, unscoped lookup.
        getAnnotations: (request: getAnnotationsRequest) =>
          queryClient.ensureQueryData({
            queryKey: getAnnotationKey(request),
            queryFn: () => universeAnnotationsClient.getAnnotations(request),
            staleTime: 60_000,
          }),
        getScopedAnnotations: (request: getAnnotationsRequest, cache: AnnotationCacheOptions) =>
          fetchSharedAnalyticsQuery(
            queryClient,
            [...getAnnotationKey(request), cache.scope],
            (signal) => universeAnnotationsClient.getAnnotations(request, signal),
            { ...cache, mrRouterEnv: cache.scope.mrRouterEnv },
          ),
        hydrateAnnotations: hydrateClientAnnotations,
      },
    }),
    [queryClient],
  );

  return (
    <UniverseAnnotationsClientContext.Provider value={value}>
      {children}
    </UniverseAnnotationsClientContext.Provider>
  );
};
