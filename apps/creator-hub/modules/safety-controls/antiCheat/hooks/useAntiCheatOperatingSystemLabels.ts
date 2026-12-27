import { useMemo } from 'react';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { AntiCheatOperatingSystem } from '../impact/antiCheatImpactOperatingSystem';

/**
 * The creator-facing name of each operating system in the trust level breakdown's filter.
 */
const useAntiCheatOperatingSystemLabels = (): Record<AntiCheatOperatingSystem, string> => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  return useMemo(
    () => ({
      [AntiCheatOperatingSystem.Android]: tPendingTranslation(
        'Android',
        'Name of the Android operating system, used to filter the anti-cheat impact estimate.',
        translationKey('Label.OperatingSystemAndroid', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatOperatingSystem.Web]: tPendingTranslation(
        'Web',
        'Name for players on a web browser, used to filter the anti-cheat impact estimate by operating system.',
        translationKey('Label.OperatingSystemWeb', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatOperatingSystem.Ios]: tPendingTranslation(
        'iOS',
        'Name of the iOS operating system, used to filter the anti-cheat impact estimate.',
        translationKey('Label.OperatingSystemIos', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatOperatingSystem.MacOs]: tPendingTranslation(
        'macOS',
        'Name of the macOS operating system, used to filter the anti-cheat impact estimate.',
        translationKey('Label.OperatingSystemMacos', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatOperatingSystem.Windows]: tPendingTranslation(
        'Windows',
        'Name of the Windows operating system, used to filter the anti-cheat impact estimate.',
        translationKey('Label.OperatingSystemWindows', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatOperatingSystem.PlayStation]: tPendingTranslation(
        'PlayStation',
        'Name of the PlayStation console operating system, used to filter the anti-cheat impact estimate.',
        translationKey('Label.OperatingSystemPlayStation', TranslationNamespace.AntiCheat),
      ),
      [AntiCheatOperatingSystem.Xbox]: tPendingTranslation(
        'Xbox',
        'Name of the Xbox console operating system, used to filter the anti-cheat impact estimate.',
        translationKey('Label.OperatingSystemXbox', TranslationNamespace.AntiCheat),
      ),
    }),
    [tPendingTranslation],
  );
};

export default useAntiCheatOperatingSystemLabels;
