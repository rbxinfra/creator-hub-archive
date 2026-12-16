import { useMemo } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import { useOptionalAnalyticsHost } from '../host/AnalyticsHostProvider';
import type { CoreAnnotationContext, CoreChartAnnotation } from '../overlays/chartOverlays';
import { coreChartQueryPolicy, RaqiV2QueryKeyRoot } from '../query/queryPolicy';
import { getQuerySourceId } from '../query/querySourceId';
import { useSurfaceQueryReadiness } from '../state/AnalyticsSurfaceStateScope';
import type { CoreChartDataBundle } from './AnalyticsChart';

export const useChartAnnotations = ({
  resource,
  metricId,
  bundle,
  breakdown,
  enabledAnnotationIds,
  enabled,
}: Pick<CoreAnnotationContext, 'resource' | 'breakdown'> & {
  readonly metricId?: string;
  readonly bundle?: CoreChartDataBundle;
  readonly enabledAnnotationIds?: readonly string[];
  readonly enabled: boolean;
}) => {
  const host = useOptionalAnalyticsHost();
  const { isActive, isWaitingForDates } = useSurfaceQueryReadiness(
    enabled && !resource.isLoading && resource.id > 0,
  );
  const annotationSources = host?.annotationSources;
  const { context, sources } = useMemo(() => {
    if (!bundle || !metricId || !enabledAnnotationIds?.length || !annotationSources?.length) {
      return { context: undefined, sources: [] };
    }
    // Ingested time series share the same sorted timestamp grid.
    const latest = bundle.series[0]?.dataPoints.at(-1)?.[0];
    const ctx: CoreAnnotationContext = {
      resource,
      metricId,
      startTime: bundle.effectiveTimeSpec.startTime,
      endTime: bundle.effectiveTimeSpec.endTime,
      granularity: bundle.granularity,
      breakdown,
      filter: bundle.filter,
      latestDataTimestamp: latest === undefined ? undefined : new Date(latest),
    };
    const selected = new Set(enabledAnnotationIds);
    return {
      context: ctx,
      sources: annotationSources.filter(
        (source) => selected.has(source.id) && (source.isSupported?.(ctx) ?? true),
      ),
    };
  }, [annotationSources, breakdown, bundle, enabledAnnotationIds, metricId, resource]);

  const { data } = useQuery<readonly CoreChartAnnotation[]>({
    ...coreChartQueryPolicy,
    queryKey: [
      ...RaqiV2QueryKeyRoot,
      'core-annotations',
      host?.queryScopeKey ?? null,
      resource.type,
      resource.id,
      metricId,
      context?.startTime.toISOString(),
      context?.endTime.toISOString(),
      context?.granularity,
      breakdown,
      context?.filter,
      context?.latestDataTimestamp?.getTime(),
      sources.map((source) => [
        source.id,
        getQuerySourceId(source),
        getQuerySourceId(source.getAnnotations),
      ]),
    ],
    enabled: isActive && !bundle?.isDataLoading && sources.length > 0,
    subscribed: sources.length > 0,
    placeholderData: undefined,
    queryFn: context
      ? async ({ signal }) => {
          const results = await Promise.allSettled(
            sources.map(async (src) => {
              const annotations = await src.getAnnotations(context, signal);
              return annotations.map((a) => ({ ...a, id: JSON.stringify([src.id, a.id]) }));
            }),
          );
          return results.flatMap((result) => {
            if (result.status === 'fulfilled') {
              return result.value;
            }
            if (!signal.aborted) {
              host?.onError?.(result.reason, { scope: 'annotation' });
            }
            return [];
          });
        }
      : skipToken,
  });
  return !isWaitingForDates && data?.length ? data : undefined;
};
