import { Badge } from '@rbx/client-content-licensing-api/v1';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

/**
 * Label, count label, and one-line meaning for each badge an IP holder can choose, plus the table
 * header.
 */
export const useContentBadgeCopy = () => {
  const { tPendingTranslation } = useTranslationWrapper(useTranslation());

  const columnHeader = tPendingTranslation(
    'Badge',
    'Agreements table column showing the license badges on the agreement creations',
    translationKey('Label.Badge', TranslationNamespace.Licenses),
  );

  const labels: Record<Badge, string> = {
    [Badge.Official]: tPendingTranslation(
      'Official',
      'Badge label for a creation made by or with the IP holder',
      translationKey('Label.OfficialBadge', TranslationNamespace.Licenses),
    ),
    [Badge.Licensed]: tPendingTranslation(
      'Licensed',
      'Badge label for a creation that uses the IP under a license',
      translationKey('Label.LicensedBadge', TranslationNamespace.Licenses),
    ),
  };

  const countLabels: Record<Badge, (count: number) => string> = {
    [Badge.Official]: (count) =>
      tPendingTranslation(
        '{count} Official',
        'Agreements table count of the agreement creations that show the Official badge. Listed with the other badge counts, as in "1 official, 10 licensed"',
        translationKey('Label.OfficialBadgeCount', TranslationNamespace.Licenses),
        { count: count.toString() },
      ),
    [Badge.Licensed]: (count) =>
      tPendingTranslation(
        '{count} Licensed',
        'Agreements table count of the agreement creations that show the Licensed badge. Listed with the other badge counts, as in "1 official, 10 licensed"',
        translationKey('Label.LicensedBadgeCount', TranslationNamespace.Licenses),
        { count: count.toString() },
      ),
  };

  const noBadgeLabel = tPendingTranslation(
    'No badge',
    'Option for showing no license badge on a creation',
    translationKey('Label.NoBadge', TranslationNamespace.Licenses),
  );

  const descriptions: Record<Badge, string> = {
    [Badge.Official]: tPendingTranslation(
      'Made by or with the IP holder.',
      'Explains what the Official badge means',
      translationKey('Description.OfficialBadge', TranslationNamespace.Licenses),
    ),
    [Badge.Licensed]: tPendingTranslation(
      'Uses the IP under a license.',
      'Explains what the Licensed badge means',
      translationKey('Description.LicensedBadge', TranslationNamespace.Licenses),
    ),
  };

  const noBadgeDescription = tPendingTranslation(
    'No badge is shown.',
    'Explains that the creation shows no license badge',
    translationKey('Description.NoBadge', TranslationNamespace.Licenses),
  );

  /** Shorter meanings for the badge dropdown in the Add agreement dialog. */
  const shortDescriptions: Record<Badge, string> = {
    [Badge.Official]: tPendingTranslation(
      'Made by the brand',
      'Badge dropdown option hint: the Official badge means the brand made the creation',
      translationKey('Description.OfficialBadgeShort', TranslationNamespace.Licenses),
    ),
    [Badge.Licensed]: tPendingTranslation(
      'Approved by the brand',
      'Badge dropdown option hint: the Licensed badge means the brand approved the creation',
      translationKey('Description.LicensedBadgeShort', TranslationNamespace.Licenses),
    ),
  };

  const noneLabel = tPendingTranslation(
    'None',
    'Badge dropdown option for showing no license badge on a creation',
    translationKey('Label.NoneBadge', TranslationNamespace.Licenses),
  );

  return {
    columnHeader,
    labels,
    countLabels,
    descriptions,
    noBadgeLabel,
    noBadgeDescription,
    shortDescriptions,
    noneLabel,
  };
};
