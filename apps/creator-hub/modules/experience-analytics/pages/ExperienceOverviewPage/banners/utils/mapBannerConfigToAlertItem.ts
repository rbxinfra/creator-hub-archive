import type {
  TPendingTranslationFunction,
  TranslationKeyToFormattedText,
} from '@modules/analytics-translations/types';
import type { BannerConfigurationWithoutKeyAndCategory } from '@modules/charts-generic/components/StatusBanner';
import { resolveBannerTitle } from '@modules/charts-generic/components/StatusBanner';
import type { UnifiedAlertItem } from '@modules/unified-alerts/types';

interface BannerConfigWithKey extends BannerConfigurationWithoutKeyAndCategory {
  key: string;
}

/**
 * Maps a backend-driven banner configuration (used by SingleStatusBanner)
 * into a UnifiedAlertItem data object.
 */
const mapBannerConfigToAlertItem = (
  config: BannerConfigWithKey,
  translate: TranslationKeyToFormattedText,
  tPendingTranslation: TPendingTranslationFunction,
): UnifiedAlertItem => {
  return {
    id: config.key,
    title: resolveBannerTitle(config.titleKey, translate, tPendingTranslation),
    description: translate(config.descriptionKey),
    learnMoreLink: config.primaryActionConfig?.link || undefined,
    learnMoreText: config.primaryActionConfig
      ? translate(config.primaryActionConfig.text)
      : undefined,
    dismissible: !!config.dismissalKey,
  };
};

export default mapBannerConfigToAlertItem;
