import { SeriesDataTypes } from '@rbx/analytics-ui';
import {
  RAQIV2MetricDisplayConfig,
  type TRAQIV2MetricDisplayConfig,
} from '@rbx/creator-hub-analytics-config';
import type {
  FormattedText,
  TranslationKey,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import {
  translationKey,
  translationKeyWithoutNamespace,
} from '@modules/analytics-translations/wrapperFunctions';
import {
  getUIMetricsFromMetricLike,
  type MetricLike,
} from '@modules/experience-analytics-shared/types/ComputedMetric';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

type DataStatusLegend = NonNullable<TRAQIV2MetricDisplayConfig['dataStatusLegend']>;

export type ResolvedIncompleteDataStatusLegend = {
  complete: TranslationKey;
  incomplete: TranslationKey;
};

const legendSignature = (legend: DataStatusLegend): string =>
  [
    legend.complete.namespace,
    legend.complete.key,
    legend.incomplete.namespace,
    legend.incomplete.key,
  ].join('\0');

const toTranslationKey = (label: DataStatusLegend['complete']): TranslationKey => ({
  key: label.key,
  namespace: label.namespace,
});

const defaultIncompleteDataStatusLegend = (): ResolvedIncompleteDataStatusLegend => ({
  complete: translationKey('Label.TypeLegendComplete', TranslationNamespace.Analytics),
  incomplete: translationKey('Label.TypeLegendIncomplete', TranslationNamespace.Analytics),
});

/**
 * Legend labels for an incomplete zone and the solid series beside it.
 * Source metrics that disagree, or that omit `dataStatusLegend`, use
 * Complete and Incomplete.
 */
export const getIncompleteDataStatusLegend = (
  metric: MetricLike,
): ResolvedIncompleteDataStatusLegend => {
  const uiMetrics = getUIMetricsFromMetricLike(metric);
  const legends = uiMetrics.flatMap((uiMetric) => {
    const legend = RAQIV2MetricDisplayConfig[uiMetric]?.dataStatusLegend;
    return legend ? [legend] : [];
  });
  const agreed = legends[0];
  if (
    !agreed ||
    legends.length !== uiMetrics.length ||
    legends.some((legend) => legendSignature(legend) !== legendSignature(agreed))
  ) {
    return defaultIncompleteDataStatusLegend();
  }

  return {
    complete: toTranslationKey(agreed.complete),
    incomplete: toTranslationKey(agreed.incomplete),
  };
};

const getTypeLegendDescription = (
  type: SeriesDataTypes,
  translate: TranslationKeyToFormattedText,
  overrideKey?: TranslationKey,
): FormattedText | null => {
  if (overrideKey) {
    return translate(overrideKey);
  }

  switch (type) {
    case SeriesDataTypes.Normal:
    case SeriesDataTypes.Total:
    case SeriesDataTypes.Scatter:
      return translate(translationKeyWithoutNamespace('Label.TypeLegendValidated'));
    case SeriesDataTypes.Projection:
      return translate(translationKeyWithoutNamespace('Label.TypeLegendUnvalidated'));
    case SeriesDataTypes.Incomplete:
      return translate(
        translationKey('Label.TypeLegendIncomplete', TranslationNamespace.Analytics),
      );
    case SeriesDataTypes.Benchmark:
      return translate(translationKeyWithoutNamespace('Label.TypeLegendBenchmark'));
    case SeriesDataTypes.Quota:
      return translate(translationKeyWithoutNamespace('Label.TypeLegendQuota'));
    case SeriesDataTypes.Comparison:
    case SeriesDataTypes.Noise:
      return null;
    default: {
      const exhaustiveCheck: never = type;
      throw new Error(`Unsupported chart type ${String(exhaustiveCheck)}`);
    }
  }
};

const isSolidSeriesType = (type: SeriesDataTypes): boolean =>
  type === SeriesDataTypes.Normal ||
  type === SeriesDataTypes.Total ||
  type === SeriesDataTypes.Scatter;

/**
 * Legend text for one zone type. When an incomplete zone and a projected zone
 * would show the same label, the incomplete entry is omitted. A chart that
 * already has a visible quota series omits the incomplete and quota zone
 * entries. The solid complete entry stays when a projection zone is also
 * present, so that zone still has a legend partner.
 */
export const zoneLegendLabel = ({
  type,
  hasIncompleteZone,
  hasProjectionZone,
  hasQuotaSeries = false,
  legend,
  translate,
}: {
  type: SeriesDataTypes;
  hasIncompleteZone: boolean;
  hasProjectionZone: boolean;
  hasQuotaSeries?: boolean;
  legend: ResolvedIncompleteDataStatusLegend;
  translate: TranslationKeyToFormattedText;
}): string => {
  if (
    hasQuotaSeries &&
    (type === SeriesDataTypes.Incomplete ||
      type === SeriesDataTypes.Quota ||
      (hasIncompleteZone && !hasProjectionZone && isSolidSeriesType(type)))
  ) {
    return '';
  }
  const overrideKey =
    type === SeriesDataTypes.Incomplete
      ? legend.incomplete
      : hasIncompleteZone && isSolidSeriesType(type)
        ? legend.complete
        : undefined;
  const label = getTypeLegendDescription(type, translate, overrideKey) ?? '';
  if (type !== SeriesDataTypes.Incomplete || !hasProjectionZone || label === '') {
    return label;
  }
  const projectionLabel = getTypeLegendDescription(SeriesDataTypes.Projection, translate) ?? '';
  return label === projectionLabel ? '' : label;
};

export default getTypeLegendDescription;
