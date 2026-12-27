import { memo, useCallback } from 'react';
import { useWatch, type Control } from 'react-hook-form';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import { openRegionalPricingPreviewDialog } from '@modules/regional-pricing/dialogs/RegionalPricingPreviewDialog';
import type { CreateSubscriptionFormType } from '../../../constants/CreateSubscriptionRegisterConstants';
import { MinimumRobuxPriceForSubscription } from '../../../constants/CreateSubscriptionRegisterConstants';

type SubscriptionRegionalPricesDisplayProps = {
  control: Control<CreateSubscriptionFormType>;
};

function SubscriptionRegionalPricesDisplay({ control }: SubscriptionRegionalPricesDisplayProps) {
  const { translate } = useTranslation();
  const { gameDetails } = useCurrentGame();

  const priceInRobux = useWatch({ name: 'priceInRobux', control });

  const isValidPrice = priceInRobux >= MinimumRobuxPriceForSubscription;
  const universeId = gameDetails?.id;

  const handleViewAllCountries = useCallback(() => {
    if (universeId === undefined) {
      return;
    }
    openRegionalPricingPreviewDialog({
      universeId,
      productType: 'DeveloperSubscriptionProduct',
      price: priceInRobux,
    });
  }, [universeId, priceInRobux]);

  return (
    <Button
      variant='Utility'
      size='XSmall'
      type='button'
      isDisabled={!isValidPrice}
      onClick={handleViewAllCountries}
      className='text-body-small content-default cursor-pointer disabled:cursor-default'
      style={{
        background: 'none',
        border: 'none',
        padding: 0,
        outline: 'none',
        textDecoration: 'underline',
      }}>
      {translate('Label.TopCountriesTableViewAllCountries')}
    </Button>
  );
}

export default memo(SubscriptionRegionalPricesDisplay);
