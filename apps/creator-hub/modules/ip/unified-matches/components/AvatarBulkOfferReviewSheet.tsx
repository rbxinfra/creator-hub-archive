import { LicenseType, type LicenseResponse } from '@rbx/client-content-licensing-api/v1';
import { useTranslation, withTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { isLicenseCompatibleWithCollectible } from '../../license-manager/agreements/utils/collectibleLicenseCompatibility';
import {
  UnifiedMatchesBulkOfferReviewSheet,
  type UnifiedGamesBulkOfferReviewSheetProps,
} from './UnifiedGamesBulkOfferReviewSheet';

const isAvatarLicenseCompatible = (license: LicenseResponse) =>
  isLicenseCompatibleWithCollectible(license, false, false);

const AvatarBulkOfferReviewSheet = (props: UnifiedGamesBulkOfferReviewSheetProps) => {
  const translation = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(translation);
  const noLicensesLabel = tPendingTranslation(
    'In order to send license offers, you need to create at least one perpetual, marketplace license for this IP Family.',
    'Error shown when a rights holder has no perpetual Avatar Marketplace license available for a Collectible match offer.',
    translationKey(
      'Description.NoPerpetualAvatarMarketplaceLicensesForIpFamily',
      TranslationNamespace.AgreementsManager,
    ),
  );

  return (
    <UnifiedMatchesBulkOfferReviewSheet
      {...props}
      licenses={props.licenses?.filter(isAvatarLicenseCompatible)}
      applicableLicenseType={LicenseType.MarketplaceSale}
      showAdditionalOfferTerms={false}
      showDauAndMaturityMetadata={false}
      noLicensesLabel={noLicensesLabel}
    />
  );
};

export default withTranslation(AvatarBulkOfferReviewSheet, [
  TranslationNamespace.AgreementsManager,
  TranslationNamespace.Controls,
]);
