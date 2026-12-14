import type { FC, ReactNode } from 'react';
import React, { useMemo } from 'react';
import { Icon, Link, TextInput } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { Asset } from '@modules/miscellaneous/common';
import type { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import type {
  TAvatarCreationTokenSaleInformation,
  TItemTypeMetadata,
  TItemTypePricing,
  TTokenItemType,
} from '../constants/AvatarCreationTokenConstants';
import { MakeupGroup } from '../constants/AvatarCreationTokenConstants';
import { priceFloorLink } from '../constants/LinkConstants';
import { getItemSalePrice } from '../utils/formHelpers';

export type TSaleInformationComponentProps = {
  onChange: (inputs: TAvatarCreationTokenSaleInformation) => void;
  value: TAvatarCreationTokenSaleInformation;
  itemType: TTokenItemType | null;
  /**
   * Floor and configured price for every item type a token will be created for.
   * Rows are listed individually once those values stop agreeing.
   */
  itemTypePricing?: TItemTypePricing[];
  priceFloor: number | undefined;
  enabledItemTypesMetadata: { [key: string]: TItemTypeMetadata };
  /**
   * Replaces the shared price inputs, for flows where each item type carries its
   * own price configuration instead.
   */
  priceConfiguration?: ReactNode;
};

type TItemTypeAmountRowsProps = {
  rows: { itemType: Asset | BundleType; displayName: string; amount: number | undefined }[];
  testIdPrefix: string;
};

const ItemTypeAmountRows: FC<TItemTypeAmountRowsProps> = ({ rows, testIdPrefix }) => (
  <div className='flex flex-col gap-xsmall'>
    {rows.map((row) => (
      <div key={String(row.itemType)} className='flex items-center gap-small'>
        <div className='text-body-medium [min-width:140px]'>{row.displayName}</div>
        <div className='flex items-center'>
          <Icon name='icon-filled-robux' size='Small' />
          <div
            data-testid={`${testIdPrefix}-${String(row.itemType)}`}
            className='text-label-medium [margin-left:6px]'>
            {row.amount}
          </div>
        </div>
      </div>
    ))}
  </div>
);

const SaleInformationComponent: FC<React.PropsWithChildren<TSaleInformationComponentProps>> = ({
  onChange,
  value,
  itemType,
  itemTypePricing,
  priceFloor,
  enabledItemTypesMetadata,
  priceConfiguration,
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

  const { translate } = useTranslation();

  const pricingRows = useMemo(
    () =>
      (itemTypePricing ?? []).map((pricing) => ({
        itemType: pricing.itemType,
        displayName: translate(enabledItemTypesMetadata[pricing.itemType].displayName),
        priceFloor: pricing.priceFloor,
        salePrice: getItemSalePrice(pricing.priceFloor, pricing.priceOffset, pricing.minimumPrice),
      })),
    [enabledItemTypesMetadata, itemTypePricing, translate],
  );

  const getPriceFloorTypeLabel = () => {
    if (pricingRows.length > 0) {
      return pricingRows.map((row) => row.displayName).join(', ');
    }
    if (itemType === null || itemType === MakeupGroup) {
      return '';
    }
    return translate(enabledItemTypesMetadata[itemType].displayName);
  };

  const hasDistinctFloors =
    new Set(
      // oxlint-disable-next-line typescript/no-unnecessary-type-conversion -- OpenCloud returns Robux fields as strings on the wire despite typed as `number`
      pricingRows.map((row) => Number(row.priceFloor ?? 0)),
    ).size > 1;
  const hasDistinctSalePrices = new Set(pricingRows.map((row) => row.salePrice)).size > 1;

  /**
   * Item types configuring their own price are always listed individually, since
   * the shared inputs a single price would summarize are not on screen.
   */
  const showItemTypeSalePrices =
    pricingRows.length > 0 && (priceConfiguration !== undefined || hasDistinctSalePrices);

  return (
    <div className='flex flex-col width-full'>
      {/* Current Price Floor */}
      {priceConfiguration === undefined ? (
        <div className='grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large [margin-top:32px]'>
          <div className='padding-right-xlarge'>
            <div className='text-heading-small'>
              {translate('Label.CurrentTypePriceFloor', {
                type: getPriceFloorTypeLabel(),
              })}
            </div>
            <div className='text-body-medium content-muted'>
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
          {hasDistinctFloors ? (
            <ItemTypeAmountRows
              rows={pricingRows.map((row) => ({
                itemType: row.itemType,
                displayName: row.displayName,
                amount: row.priceFloor,
              }))}
              testIdPrefix='summary-price-floor'
            />
          ) : (
            <div className='flex items-center'>
              <Icon name='icon-filled-robux' size='Medium' />
              <div data-testid='price-floor' className='text-label-large [margin-left:6px]'>
                {priceFloor}
              </div>
            </div>
          )}
        </div>
      ) : null}
      {/* Offset */}
      {priceConfiguration !== undefined ? (
        <div className='[margin-top:16px]'>{priceConfiguration}</div>
      ) : (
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
      )}
      {/* Calculated Price */}
      <div
        className={`grid [grid-template-columns:1fr] large:[grid-template-columns:5fr_7fr] gap-y-large [margin-top:64px] ${
          showItemTypeSalePrices ? 'items-start' : 'items-center'
        }`}>
        <div>
          <div className='text-heading-small'>{translate('Label.ItemPriceTitle')}</div>
        </div>
        <div>
          {showItemTypeSalePrices ? (
            <ItemTypeAmountRows
              rows={pricingRows.map((row) => ({
                itemType: row.itemType,
                displayName: row.displayName,
                amount: row.salePrice,
              }))}
              testIdPrefix='summary-calculated-price'
            />
          ) : (
            <div className='flex items-center [margin-bottom:3px]'>
              <Icon name='icon-filled-robux' size='Medium' />
              <div data-testid='calculated-price' className='text-label-large [margin-left:6px]'>
                {getItemSalePrice(priceFloor, priceOffset, minimumPrice)}
              </div>
            </div>
          )}
          <div className='text-body-medium content-muted'>
            {translate('Label.PriceFloorBreakdown')}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SaleInformationComponent;
