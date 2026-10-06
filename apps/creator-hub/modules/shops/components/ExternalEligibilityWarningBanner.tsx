import { Alert } from '@rbx/foundation-ui';
import { useTranslationWithNamespace, withTranslation } from '@rbx/intl';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { dashboard } from '@modules/miscellaneous/urls/creatorHub';
import { ButtonLink } from '@modules/monetization-shared/button-link';
import { useGetCreatorShopConfig } from '../queries/useGetCreatorShopConfig';

type ExternalEligibilityWarningBannerProps = {
  shopId: number;
  universeId: number;
};

function ExternalEligibilityWarningBanner({
  shopId,
  universeId,
}: ExternalEligibilityWarningBannerProps) {
  const { translate } = useTranslationWithNamespace(TranslationNamespace.PersonalizedShop);
  const { data: shopConfig } = useGetCreatorShopConfig(shopId);

  const hasExternallyIneligibleShopItems =
    shopConfig?.outOfExperienceSummary.externalEligibility === 'Ineligible';

  if (!hasExternallyIneligibleShopItems) {
    return null;
  }

  return (
    <Alert variant='Feedback' severity='Warning' hasCloseAffordance={false}>
      <div className='flex items-start gap-x-large gap-y-medium large:gap-y-none width-full wrap large:no-wrap'>
        <div className='flex flex-col gap-xsmall grow-1 min-width-0'>
          <strong>{translate('Heading.ExternalEligibilityWarning')}</strong>
          <span>{translate('Description.ExternalEligibilityWarning')}</span>
        </div>
        <ButtonLink
          href={dashboard.getDeveloperProductPurchasesBlockedUrl(universeId)}
          className='shrink-0'
          variant='Standard'
          size='Medium'>
          {translate('Action.ViewExternalEligibilityReport')}
        </ButtonLink>
      </div>
    </Alert>
  );
}

export default withTranslation(ExternalEligibilityWarningBanner, [
  TranslationNamespace.PersonalizedShop,
]);
