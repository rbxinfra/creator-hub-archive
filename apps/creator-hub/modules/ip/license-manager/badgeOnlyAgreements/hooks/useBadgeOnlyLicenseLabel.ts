import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/** Shown in place of the hidden license behind badge-only agreements. */
export const useBadgeOnlyLicenseLabel = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());
  return tPendingTranslation(
    'Badge-only license',
    'Shown in place of the license name for an agreement that only gives the creation a badge, such as Official or Licensed',
    translationKey('Label.BadgeOnlyLicense', TranslationNamespace.Licenses),
  );
};
