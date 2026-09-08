import type { FC } from 'react';
import React from 'react';
import { Icon, Link, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { Asset } from '@modules/miscellaneous/common';
import type { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import type {
  TAvatarCreationTokenSaleInformation,
  TItemTypeMetadata,
} from '../constants/AvatarCreationTokenConstants';
import { priceFloorLink } from '../constants/LinkConstants';

export type TSaleInformationComponentProps = {
  onChange: (inputs: TAvatarCreationTokenSaleInformation) => void;
  value: TAvatarCreationTokenSaleInformation;
  itemType: Asset | BundleType | null;
  priceFloor: number | undefined;
  enabledItemTypesMetadata: { [key: string]: TItemTypeMetadata };
};

const SaleInformationComponent: FC<React.PropsWithChildren<TSaleInformationComponentProps>> = ({
  onChange,
  value,
  itemType,
  priceFloor,
  enabledItemTypesMetadata,
}) => {
  const { priceOffset, minimumPrice } = value;

  const handleValueChange = (newValues: TAvatarCreationTokenSaleInformation) => {
    onChange(newValues);
  };

  const handlePriceOffsetChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    const newPriceOffset = +e.target.value;
    if (newPriceOffset >= 0 && newPriceOffset <= Number.MAX_SAFE_INTEGER) {
      handleValueChange({ ...value, priceOffset: newPriceOffset });
    }
  };

  const handleMinimumPriceChange = (
    e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
    const newMinimumPrice = +e.target.value;
    if (newMinimumPrice >= 0 && newMinimumPrice <= Number.MAX_SAFE_INTEGER) {
      handleValueChange({ ...value, minimumPrice: newMinimumPrice });
    }
  };

  function calculatePrice() {
    const floor = priceFloor ?? 0;
    const offset = priceOffset ?? 0;
    const minPrice = minimumPrice ?? 0;
    // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- runtime priceFloor may be a string; force numeric addition
    return Math.max(+floor + +offset, minPrice);
  }

  const { translate } = useTranslation();

  return (
    <div className='flex flex-col width-full'>
      {/* Current Price Floor */}
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large [margin-top:32px]'>
        <div className='padding-right-xlarge'>
          <div className='text-heading-small'>
            {translate('Label.CurrentTypePriceFloor', {
              type: itemType ? translate(enabledItemTypesMetadata[itemType].displayName) : '',
            })}
          </div>
          <div className='text-body-medium content-muted'>
            {translate('Message.ItemMinimumPrice')}{' '}
            <Link
              href={priceFloorLink}
              target='_blank'
              variant='Inline'
              underline='always'
              isExternal={false}>
              {translate('Action.LearnMore')}
            </Link>
          </div>
        </div>
        <div className='flex items-center'>
          <Icon name='icon-filled-robux' size='Medium' />
          <div data-testid='price-floor' className='text-label-large [margin-left:6px]'>
            {priceFloor}
          </div>
        </div>
      </div>
      {/* Offset */}
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large [margin-top:40px]'>
        <div className='[padding-right:64px]'>
          <div className='text-heading-small'>{translate('Label.PriceConfigurations')}</div>
          <div className='text-body-medium content-muted'>{translate('Message.SetPrice')}</div>
        </div>
        <div>
          <TextInput
            id='amountAbovePriceFloor'
            onChange={handlePriceOffsetChange}
            label={translate('Label.AmountAbovePriceFloor')}
            className='width-full [margin-bottom:30px]'
            value={priceOffset != null ? String(priceOffset) : ''}
            inputMode='numeric'
            size='Large'
            leadingIconName='icon-filled-robux'
            labelTooltip={{ title: translate('Label.DynamicFloorAboveAmountTooltip') }}
          />
          <TextInput
            id='minimumSalePrice'
            label={translate('Label.DoNotPriceBelow')}
            className='width-full [margin-bottom:4px]'
            value={minimumPrice ? String(minimumPrice) : ''}
            onChange={handleMinimumPriceChange}
            inputMode='numeric'
            size='Large'
            leadingIconName='icon-filled-robux'
            labelTooltip={{ title: translate('Label.DynamicFloorMinSalePriceToolTip') }}
          />
        </div>
      </div>
      {/* Calculated Price */}
      <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large items-center [margin-top:64px]'>
        <div>
          <div className='text-heading-small'>{translate('Label.ItemPriceTitle')}</div>
        </div>
        <div>
          <div className='flex items-center [margin-bottom:3px]'>
            <Icon name='icon-filled-robux' size='Medium' />
            <div data-testid='calculated-price' className='text-label-large [margin-left:6px]'>
              {calculatePrice()}
            </div>
          </div>
          <div className='text-body-medium content-muted'>
            {translate('Label.PriceFloorBreakdown')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SaleInformationComponent;
