import { CreatorEarningsBucket } from '@rbx/client-content-licensing-api/v1';
import type { TPendingTranslationFunction } from '@modules/analytics-translations/types';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { getCreatorEarningsBucketText } from '@modules/licenses/utils/creatorEarningsRequirementText';
import { TranslationNamespace } from '@modules/miscellaneous/localization';

export const getCreatorEarningsLabel = (tPendingTranslation: TPendingTranslationFunction): string =>
  tPendingTranslation(
    '90 day earnings',
    "Label for an Avatar Marketplace creator's earnings over the previous 90 days",
    translationKey('Label.NinetyDayEarningsBucket', TranslationNamespace.AgreementsManager),
  );

export const getCreatorEarningsBucketLabel = (
  bucket: CreatorEarningsBucket | undefined,
  translate: (key: string) => string,
  tPendingTranslation: TPendingTranslationFunction,
): string | undefined => {
  switch (bucket) {
    case CreatorEarningsBucket.BelowMinimum:
      return tPendingTranslation(
        '< 1000',
        'Label shown to indicate a number value is below 1000',
        translationKey('Label.Under1000', TranslationNamespace.AgreementsManager),
      );
    case CreatorEarningsBucket.Small:
    case CreatorEarningsBucket.Medium:
    case CreatorEarningsBucket.Large:
    case CreatorEarningsBucket.VeryLarge:
      return getCreatorEarningsBucketText(bucket, translate, tPendingTranslation);
    case CreatorEarningsBucket.Invalid:
    case CreatorEarningsBucket.NotApplicable:
    case undefined:
    default:
      return undefined;
  }
};
