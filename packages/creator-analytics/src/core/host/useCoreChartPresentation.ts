import { useMemo } from 'react';
import { createCoreRendererDependencies } from '../adapters/seriesIngestionAdapter';
import type { TranslationDescriptor } from '../types/metadata';
import { normalizeIntlLocale } from '../utils/normalizeIntlLocale';
import { useOptionalAnalyticsHost } from './AnalyticsHostProvider';

export const useCoreChartPresentation = () => {
  const host = useOptionalAnalyticsHost();
  return useMemo(() => {
    const locale = normalizeIntlLocale(host?.locale ?? 'en-US');
    const translate = (
      descriptor: TranslationDescriptor,
      params?: Readonly<Record<string, string | number>>,
    ) =>
      host
        ? host.translate(
            descriptor,
            params && Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
          )
        : descriptor.key;
    return {
      locale,
      translate,
      isLuobu: host?.isLuobu ?? false,
      rendererDeps: createCoreRendererDependencies({
        locale,
        translate,
        entityMaps: host?.entityMaps,
      }),
    };
  }, [host]);
};
