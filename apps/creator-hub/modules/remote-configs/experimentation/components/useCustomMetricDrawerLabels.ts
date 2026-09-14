import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { CustomMetricCategory } from '../types/CustomMetric';
import { CustomMetricCalculation } from '../types/CustomMetricCalculation';
import type { PrimarySelectionField } from '../utils/customMetricDraft';

export type CustomMetricDrawerLabels = {
  addTitle: string;
  editTitle: string;
  definition: string;
  sourceLabel: string;
  sourcePlaceholder: string;
  categoryLabel: Record<CustomMetricCategory, string>;
  // Keyed by primary-selection field (currency / funnel / funnelStep /
  // customEvent) so each selection — including funnel step — has its own copy.
  primaryLabel: Record<PrimarySelectionField, string>;
  primaryPlaceholder: Record<PrimarySelectionField, string>;
  calculationLabel: string;
  calculationPlaceholder: string;
  calculationOption: Record<CustomMetricCalculation, string>;
  // Short, localized calculation labels used when building the auto-generated
  // metric NAME (distinct from the fuller `calculationOption` dropdown labels).
  calculationShortLabel: Record<CustomMetricCalculation, string>;
  // Localized "+N more" suffix for the auto-generated name when more filter
  // values are selected than fit inline.
  formatMoreFilters: (overflowCount: number) => string;
  nameLabel: string;
  namePlaceholder: string;
  nameHint: string;
  save: string;
  cancel: string;
  resetAll: string;
};

/**
 * All user-facing copy for the custom-metric drawer body, resolved via
 * `tPendingTranslation` (copy isn't finalized, so the keys are intentionally
 * unregistered). Extracted from {@link CustomMetricDrawer} so the sizeable
 * per-category / per-calculation label maps don't clutter the render. Each
 * calculation and source keeps its own key so they can be localized
 * independently.
 */
const useCustomMetricDrawerLabels = (): CustomMetricDrawerLabels => {
  const { translate, tPendingTranslation } = useTranslationWrapper(useTranslation());

  return {
    addTitle: tPendingTranslation(
      'Add custom metric',
      'Title of the drawer when adding a new custom metric.',
      translationKey(
        'Title.ExperimentCreation.AddCustomMetricDrawer',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    editTitle: tPendingTranslation(
      'Edit custom metric',
      'Title of the drawer when editing an existing custom metric.',
      translationKey(
        'Title.ExperimentCreation.EditCustomMetric',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    definition: tPendingTranslation(
      'Definition',
      'Heading for the definition section of the custom metric drawer.',
      translationKey(
        'Label.ExperimentCreation.CustomMetricDefinition',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    sourceLabel: tPendingTranslation(
      'Source',
      'Label for the source (category) dropdown in the custom metric drawer.',
      translationKey(
        'Label.ExperimentCreation.CustomMetricSource',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    sourcePlaceholder: tPendingTranslation(
      'Select source',
      'Placeholder for the source dropdown in the custom metric drawer.',
      translationKey(
        'Placeholder.ExperimentCreation.CustomMetricSource',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    categoryLabel: {
      [CustomMetricCategory.Economy]: tPendingTranslation(
        'Economy',
        'Economy source option in the custom metric drawer.',
        translationKey(
          'Label.CustomMetricSource.Economy',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCategory.Funnel]: tPendingTranslation(
        'Funnel',
        'Funnel source option in the custom metric drawer.',
        translationKey(
          'Label.CustomMetricSource.Funnel',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCategory.Custom]: tPendingTranslation(
        'Custom',
        'Custom source option in the custom metric drawer.',
        translationKey(
          'Label.CustomMetricSource.Custom',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    },
    primaryLabel: {
      currency: tPendingTranslation(
        'Currency',
        'Label for the currency selection in the economy custom metric drawer.',
        translationKey(
          'Label.ExperimentCreation.CustomMetricCurrency',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      funnel: tPendingTranslation(
        'Funnel',
        'Label for the funnel selection in the funnel custom metric drawer.',
        translationKey(
          'Label.ExperimentCreation.CustomMetricFunnel',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      funnelStep: tPendingTranslation(
        'Funnel step',
        'Label for the funnel step selection in the funnel custom metric drawer.',
        translationKey(
          'Label.ExperimentCreation.CustomMetricFunnelStep',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      customEvent: tPendingTranslation(
        'Event type',
        'Label for the event type selection in the custom event metric drawer.',
        translationKey(
          'Label.ExperimentCreation.CustomMetricEventType',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    },
    primaryPlaceholder: {
      currency: tPendingTranslation(
        'Select currency',
        'Placeholder for the currency selection in the economy custom metric drawer.',
        translationKey(
          'Placeholder.ExperimentCreation.CustomMetricCurrency',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      funnel: tPendingTranslation(
        'Select funnel',
        'Placeholder for the funnel selection in the funnel custom metric drawer.',
        translationKey(
          'Placeholder.ExperimentCreation.CustomMetricFunnel',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      funnelStep: tPendingTranslation(
        'Select step',
        'Placeholder for the funnel step selection in the funnel custom metric drawer.',
        translationKey(
          'Placeholder.ExperimentCreation.CustomMetricFunnelStep',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      customEvent: tPendingTranslation(
        'Select event type',
        'Placeholder for the event type selection in the custom event metric drawer.',
        translationKey(
          'Placeholder.ExperimentCreation.CustomMetricEventType',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    },
    calculationLabel: tPendingTranslation(
      'Calculation',
      'Label for the calculation dropdown in the custom metric drawer.',
      translationKey(
        'Label.ExperimentCreation.CustomMetricCalculation',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    calculationPlaceholder: tPendingTranslation(
      'Select calculation',
      'Placeholder for the calculation dropdown in the custom metric drawer.',
      translationKey(
        'Placeholder.ExperimentCreation.CustomMetricCalculation',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    calculationOption: {
      [CustomMetricCalculation.AverageCustomValue]: tPendingTranslation(
        'Average value per participant',
        'Custom-event calculation: average custom value across users who logged the event.',
        translationKey(
          'Label.CustomMetricCalculation.AverageCustomValue',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageCustomValueAllUsers]: tPendingTranslation(
        'Average value per all users',
        'Custom-event calculation: average custom value across all enrolled users.',
        translationKey(
          'Label.CustomMetricCalculation.AverageCustomValueAllUsers',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.CustomPenetration]: tPendingTranslation(
        'Participation (% all users)',
        'Custom-event calculation: share of enrolled users who logged the event at least once.',
        translationKey(
          'Label.CustomMetricCalculation.CustomPenetration',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageNetCurrencyDelta]: tPendingTranslation(
        'Net amount per participant',
        'Economy calculation: average net currency change (sources minus sinks) per user.',
        translationKey(
          'Label.CustomMetricCalculation.AverageNetCurrencyDelta',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageCurrencySourceDelta]: tPendingTranslation(
        'Source amount per participant',
        'Economy calculation: average currency gained (sources) per user.',
        translationKey(
          'Label.CustomMetricCalculation.AverageCurrencySourceDelta',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageCurrencySinkDelta]: tPendingTranslation(
        'Sink amount per participant',
        'Economy calculation: average currency spent (sinks) per user.',
        translationKey(
          'Label.CustomMetricCalculation.AverageCurrencySinkDelta',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.PerUserFunnelConversion]: tPendingTranslation(
        'Per-user conversion %',
        'Funnel calculation: per-user funnel completion rate.',
        translationKey(
          'Label.CustomMetricCalculation.PerUserFunnelConversion',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.PerInstanceFunnelConversion]: tPendingTranslation(
        'Per-funnel session conversion %',
        'Funnel calculation: per-instance (session) funnel completion rate.',
        translationKey(
          'Label.CustomMetricCalculation.PerInstanceFunnelConversion',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    },
    // Short forms used in the auto-generated metric name (per the auto-naming
    // spec). Kept separate from `calculationOption` so the compact name reads
    // well while the dropdown keeps its descriptive labels.
    calculationShortLabel: {
      [CustomMetricCalculation.AverageCustomValue]: tPendingTranslation(
        'Avg',
        'Short calculation label in an auto-generated metric name: average value per participant.',
        translationKey(
          'Label.CustomMetricNameCalc.AverageCustomValue',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageCustomValueAllUsers]: tPendingTranslation(
        'All-user avg',
        'Short calculation label in an auto-generated metric name: average value per all users.',
        translationKey(
          'Label.CustomMetricNameCalc.AverageCustomValueAllUsers',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.CustomPenetration]: tPendingTranslation(
        'Participation',
        'Short calculation label in an auto-generated metric name: participation (% all users).',
        translationKey(
          'Label.CustomMetricNameCalc.CustomPenetration',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageNetCurrencyDelta]: tPendingTranslation(
        'Net avg',
        'Short calculation label in an auto-generated metric name: net amount per participant.',
        translationKey(
          'Label.CustomMetricNameCalc.AverageNetCurrencyDelta',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageCurrencySourceDelta]: tPendingTranslation(
        'Source avg',
        'Short calculation label in an auto-generated metric name: source amount per participant.',
        translationKey(
          'Label.CustomMetricNameCalc.AverageCurrencySourceDelta',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.AverageCurrencySinkDelta]: tPendingTranslation(
        'Sink avg',
        'Short calculation label in an auto-generated metric name: sink amount per participant.',
        translationKey(
          'Label.CustomMetricNameCalc.AverageCurrencySinkDelta',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.PerUserFunnelConversion]: tPendingTranslation(
        'User conversion',
        'Short calculation label in an auto-generated metric name: per-user conversion %.',
        translationKey(
          'Label.CustomMetricNameCalc.PerUserFunnelConversion',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
      [CustomMetricCalculation.PerInstanceFunnelConversion]: tPendingTranslation(
        'Funnel session conversion',
        'Short calculation label in an auto-generated metric name: per-funnel session conversion %.',
        translationKey(
          'Label.CustomMetricNameCalc.PerInstanceFunnelConversion',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
      ),
    },
    formatMoreFilters: (overflowCount: number) =>
      tPendingTranslation(
        '+{count} more',
        'Suffix in an auto-generated custom metric name for filter values beyond the first few shown; {count} is how many more.',
        translationKey(
          'Message.ExperimentCreation.CustomMetricNameMoreFilters',
          TranslationNamespace.UniverseConfigAndExperimentation,
        ),
        { count: String(overflowCount) },
      ),
    nameLabel: tPendingTranslation(
      'Metric name',
      'Label for the metric name field in the custom metric drawer.',
      translationKey(
        'Label.ExperimentCreation.CustomMetricName',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    namePlaceholder: tPendingTranslation(
      'Metric name',
      'Placeholder for the metric name field in the custom metric drawer.',
      translationKey(
        'Placeholder.ExperimentCreation.CustomMetricName',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    nameHint: tPendingTranslation(
      'Auto-generated based on your selections. You can edit or reset this anytime.',
      'Helper text under the metric name field in the custom metric drawer.',
      translationKey(
        'Message.ExperimentCreation.CustomMetricNameHint',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
    save: translate(translationKey('Action.Save', TranslationNamespace.Controls)),
    cancel: translate(translationKey('Action.Cancel', TranslationNamespace.Controls)),
    resetAll: tPendingTranslation(
      'Reset all',
      'Button that resets all fields in the custom metric drawer.',
      translationKey(
        'Action.ExperimentCreation.ResetCustomMetric',
        TranslationNamespace.UniverseConfigAndExperimentation,
      ),
    ),
  };
};

export default useCustomMetricDrawerLabels;
