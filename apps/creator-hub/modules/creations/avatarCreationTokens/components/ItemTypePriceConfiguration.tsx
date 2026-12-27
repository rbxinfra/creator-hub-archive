import type { FC } from 'react';
import React from 'react';
import { Icon, Link, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { Asset } from '@modules/miscellaneous/common';
import type { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import type { TAvatarCreationTokenItemTypeSaleInformation } from '../constants/AvatarCreationTokenConstants';
import { priceFloorLink } from '../constants/LinkConstants';
import { getItemSalePrice } from '../utils/formHelpers';

export type TItemTypePriceConfigurationProps = {
  itemType: Asset | BundleType;
  displayName: string;
  priceFloor: number | undefined;
  value: TAvatarCreationTokenItemTypeSaleInformation;
  onChange: (value: TAvatarCreationTokenItemTypeSaleInformation) => void;
};

const ItemTypePriceConfiguration: FC<React.PropsWithChildren<TItemTypePriceConfigurationProps>> = ({
  itemType,
  displayName,
  priceFloor,
  value,
  onChange,
}) => {
  const { translate } = useTranslation();
  const { priceOffset, minimumPrice } = value;

  const handlePriceOffsetChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    const newPriceOffset = +e.target.value;
    if (newPriceOffset >= 0 && newPriceOffset <= Number.MAX_SAFE_INTEGER) {
      onChange({ ...value, priceOffset: newPriceOffset });
    }
  };

  const handleMinimumPriceChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    const newMinimumPrice = +e.target.value;
    if (newMinimumPrice >= 0 && newMinimumPrice <= Number.MAX_SAFE_INTEGER) {
      onChange({ ...value, minimumPrice: newMinimumPrice });
    }
  };

  return (
    <div
      className='flex flex-col width-full gap-large [margin-top:16px]'
      data-testid={`itemTypePricing-${String(itemType)}`}>
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-small'>
        <div className='padding-right-xlarge'>
          <div className='text-label-medium content-emphasis'>
            {translate('Label.CurrentTypePriceFloor', { type: displayName })}
          </div>
          <div className='text-body-small content-muted'>
            <span>{translate('Message.ItemMinimumPrice')}</span>{' '}
            <Link
              href={priceFloorLink}
              target='_blank'
              variant='Inline'
              underline='always'
              isExternal={false}>
              {translate('Action.ViewDetails')}
            </Link>
          </div>
        </div>
        <div className='flex items-center'>
          <Icon name='icon-filled-robux' size='Small' />
          <div
            data-testid={`price-floor-${String(itemType)}`}
            className='text-label-medium [margin-left:6px]'>
            {priceFloor}
          </div>
        </div>
      </div>
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-small'>
        <div className='padding-right-xlarge'>
          <div className='text-label-medium content-emphasis'>
            {translate('Label.PriceConfigurations')}
          </div>
          <div className='text-body-small content-muted'>{translate('Message.SetPrice')}</div>
        </div>
        <div>
          <TextInput
            id={`amountAbovePriceFloor-${String(itemType)}`}
            onChange={handlePriceOffsetChange}
            label={translate('Label.AmountAbovePriceFloor')}
            className='width-full [margin-bottom:16px]'
            value={priceOffset != null ? String(priceOffset) : ''}
            inputMode='numeric'
            size='Medium'
            leadingIconName='icon-filled-robux'
            labelTooltip={{ title: translate('Label.DynamicFloorAboveAmountTooltip') }}
          />
          <TextInput
            id={`minimumSalePrice-${String(itemType)}`}
            label={translate('Label.DoNotPriceBelow')}
            className='width-full'
            value={minimumPrice ? String(minimumPrice) : ''}
            onChange={handleMinimumPriceChange}
            inputMode='numeric'
            size='Medium'
            leadingIconName='icon-filled-robux'
            labelTooltip={{ title: translate('Label.DynamicFloorMinSalePriceToolTip') }}
          />
        </div>
      </div>
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-small items-center'>
        <div className='text-label-medium content-emphasis'>
          {translate('Label.ItemPriceTitle')}
        </div>
        <div>
          <div className='flex items-center'>
            <Icon name='icon-filled-robux' size='Small' />
            <div
              data-testid={`calculated-price-${String(itemType)}`}
              className='text-label-medium [margin-left:6px]'>
              {getItemSalePrice(priceFloor, priceOffset, minimumPrice)}
            </div>
          </div>
          <div className='text-body-small content-muted'>
            {translate('Label.PriceFloorBreakdown')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ItemTypePriceConfiguration;
