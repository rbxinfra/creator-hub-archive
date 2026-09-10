import { RAQIV2DimensionDisplayConfig } from '@rbx/creator-hub-analytics-config';
import type { RAQIV2Dimension } from '@rbx/creator-hub-analytics-config';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import type { CustomMetric } from '../types/CustomMetric';
import { CustomMetricCategory } from '../types/CustomMetric';
import { getMetricPrimaryValue } from '../utils/customMetricOptions';

export type CustomMetricBadges = {
  // Localized display name for a dimension (e.g. the chip's leading label).
  filterDimensionLabel: (dimension: RAQIV2Dimension) => string;
  // A single "<dimension>: <values>" unit — the filter chips on a metric.
  dimensionValueLabel: (dimension: RAQIV2Dimension, values: string[]) => string;
  // The metric's primary source line ("<source>: <value>", e.g.
  // "Event: HerbsCollected"), or null when the metric has no primary value
  // chosen.
  primaryValueLabel: (metric: CustomMetric) => string | null;
};

/**
 * Shared copy for the dimension/value chips shown on a custom metric —
 * the filter chips on a metric row (CustomMetricsCard) and the filter chips +
 * primary "source" line inside the "Add from past experiment" modal
 * (AddMetricFromPastExperimentModal). Centralized here so both render dimension
 * labels identically, reusing the analytics config's dimension display names
 * (the same source the explore-mode / economy / funnel pages use).
 */
const useCustomMetricBadges = (): CustomMetricBadges => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  // Formats a "<label>: <values>" unit as a single translation so translators
  // own the separator/ordering rather than it being concatenated at the call
  // site. Used by both the filter chips and the primary source line. The
  // registered `CustomMetricFilterBadge` string uses a `{dimension}` token, so
  // the label is passed through it (it holds a dimension name or a source word).
  const labeledValues = (label: string, values: string[]): string =>
    tPendingTranslation(
      '{dimension}: {values}',
      'A custom metric label (dimension or source) followed by its value(s), used for filter chips and the metric source line.',
      translationKey(
        'Label.ExperimentCreation.CustomMetricFilterBadge',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
      { dimension: label, values: values.join(', ') },
    );

  const filterDimensionLabel = (dimension: RAQIV2Dimension): string =>
    translate(RAQIV2DimensionDisplayConfig[dimension].name);

  const dimensionValueLabel = (dimension: RAQIV2Dimension, values: string[]): string =>
    labeledValues(filterDimensionLabel(dimension), values);

  // The short "source" word shown before a metric's primary value. Uses a
  // dedicated per-category label (rather than the primary dimension's display
  // name) so it always resolves and matches the design copy ("Event", "Currency",
  // "Funnel").
  const sourceLabel = (metric: CustomMetric): string => {
    switch (metric.category) {
      case CustomMetricCategory.Economy:
        return tPendingTranslation(
          'Currency',
          'Source label before the currency value of an economy custom metric.',
          translationKey(
            'Label.ExperimentCreation.CustomMetricSourceCurrency',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      case CustomMetricCategory.Funnel:
        return tPendingTranslation(
          'Funnel',
          'Source label before the funnel value of a funnel custom metric.',
          translationKey(
            'Label.ExperimentCreation.CustomMetricSourceFunnel',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      case CustomMetricCategory.Custom:
        return tPendingTranslation(
          'Event',
          'Source label before the event value of a custom-event metric.',
          translationKey(
            'Label.ExperimentCreation.CustomMetricSourceEvent',
            TranslationNamespace.UniverseConfigAndExperimentation,
          ),
        );
      default: {
        const exhaustiveCheck: never = metric;
        throw new Error(`Unhandled custom metric category: ${String(exhaustiveCheck)}`);
      }
    }
  };

  const primaryValueLabel = (metric: CustomMetric): string | null => {
    const { value } = getMetricPrimaryValue(metric);
    return value ? labeledValues(sourceLabel(metric), [value]) : null;
  };

  return { filterDimensionLabel, dimensionValueLabel, primaryValueLabel };
};

export default useCustomMetricBadges;
