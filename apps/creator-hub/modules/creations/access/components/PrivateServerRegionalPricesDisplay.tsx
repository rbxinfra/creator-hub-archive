import { memo, useCallback } from 'react';
import { useFormState, useWatch } from 'react-hook-form';
import { Button } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { InfoOutlinedIcon, Tooltip } from '@rbx/ui';
import { openRegionalPricingPreviewDialog } from '@modules/regional-pricing/dialogs/RegionalPricingPreviewDialog';
import type { ExperienceAccessFormType } from '../ExperienceAccessTypes';

type Props = {
  universeId: number;
  minimumPrice: number;
};

function PrivateServerRegionalPricesDisplay({ universeId, minimumPrice }: Props) {
  const { translate } = useTranslation();

  const { errors } = useFormState<ExperienceAccessFormType>({
    name: 'privateServerPrice',
  });
  const currentPrice = useWatch<ExperienceAccessFormType, 'privateServerPrice'>({
    name: 'privateServerPrice',
  });

  const priceValue = currentPrice ? parseInt(String(currentPrice), 10) : 0;
  const hasValidPrice = priceValue >= minimumPrice && !errors.privateServerPrice;

  const handleViewRegionalPrices = useCallback(() => {
    openRegionalPricingPreviewDialog({
      universeId,
      productType: 'PrivateServer',
      price: priceValue,
    });
  }, [universeId, priceValue]);

  return (
    <div className='flex items-center gap-x-xsmall no-wrap padding-x-xxlarge padding-bottom-small'>
      <span className='text-body-small content-default text-no-wrap'>
        {translate('Label.RegionalPricingIsEnabled')}
      </span>
      <Tooltip title={translate('Tooltip.EnableRegionalPricingDetailed')} placement='right' arrow>
        <InfoOutlinedIcon fontSize='small' />
      </Tooltip>
      <Button
        variant='Link'
        size='Small'
        isDisabled={!hasValidPrice}
        onClick={handleViewRegionalPrices}>
        {translate('Label.ViewRegionalPrices')}
      </Button>
    </div>
  );
}

export default memo(PrivateServerRegionalPricesDisplay);
