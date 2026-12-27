import type { TranslationKey } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { MetricTemplateType } from '../types/MetricTemplateType';

/**
 * Display order of the metric set options in the create-experiment dropdown.
 */
export const METRIC_SET_OPTION_ORDER: readonly MetricTemplateType[] = [
  MetricTemplateType.Default,
  MetricTemplateType.Ads,
  MetricTemplateType.Custom,
];

/**
 * Registered translation keys for each metric set's display name. Shared so the
 * create-flow dropdown and the experiment details card render the same label
 * for a given set rather than each mapping it independently.
 */
export const METRIC_SET_LABEL_TRANSLATION_KEYS: Record<MetricTemplateType, TranslationKey> = {
  [MetricTemplateType.Default]: translationKey(
    'Label.MetricSet.Default',
    TranslationNamespace.UniverseConfigAndExperimentation,
  ),
  [MetricTemplateType.Ads]: translationKey(
    'Label.MetricSet.Ads',
    TranslationNamespace.UniverseConfigAndExperimentation,
  ),
  [MetricTemplateType.Custom]: translationKey(
    'Label.MetricSet.Custom',
    TranslationNamespace.UniverseConfigAndExperimentation,
  ),
};
