import type { FC } from 'react';
import React, { createContext, useCallback, useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Annotation } from '@rbx/client-analytics-annotations-api/v1';
import type { TranslationKeyToFormattedText } from '@modules/analytics-translations/types';
import type {
  getAnnotationsRequest,
  TGenericAnnotationType,
} from '@modules/clients/analytics/annotations/annotations';
import { universeAnnotationsClient } from '@modules/clients/analytics/annotations/universeAnnotations';
import type { AnnotationsClientProviderState } from '../../types/AnnotationsClientProviderState';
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

export const UniverseAnnotationsClientProvider: FC<React.PropsWithChildren> = ({ children }) => {
  const queryClient = useQueryClient();

  const getCachedAnnotations = useCallback(
    async (request: getAnnotationsRequest): Promise<Annotation[]> => {
      const { annotationType, resource, placeId, rootPlaceId, funnelName, startUtc, endUtc } =
        request;

      const queryKey = [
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

      const annotations = await queryClient.ensureQueryData({
        queryKey,
        queryFn: () => universeAnnotationsClient.getAnnotations(request),
        staleTime: 60_000, // 60 seconds
      });

      return annotations;
    },
    [queryClient],
  );

  const value = useMemo(() => {
    return {
      annotationsClient: {
        ...universeAnnotationsClient,
        getAnnotations: getCachedAnnotations,
        hydrateAnnotations: hydrateClientAnnotations,
      },
    };
  }, [getCachedAnnotations]);

  return (
    <UniverseAnnotationsClientContext.Provider value={value}>
      {children}
    </UniverseAnnotationsClientContext.Provider>
  );
};
