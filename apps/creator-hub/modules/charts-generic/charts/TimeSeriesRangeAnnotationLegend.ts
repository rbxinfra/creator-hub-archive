import { SeriesDataTypes } from '@rbx/analytics-ui';
import type {
  FormattedText,
  TranslationKey,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import {
  translationKey,
  translationKeyWithoutNamespace,
} from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export type ResolvedIncompleteDataStatusLegend = {
  complete: TranslationKey;
  incomplete: TranslationKey;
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
