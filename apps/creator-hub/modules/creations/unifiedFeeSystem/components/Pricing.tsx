import type { ReactElement } from 'react';
import { useState } from 'react';
import type {
  RobloxItemConfigurationApiGetItemResponse,
  RobloxItemConfigurationApiModelsMarketplaceItemRegionalRentalPrice,
  RobloxItemConfigurationApiRentalOption,
} from '@rbx/client-itemconfiguration/v1';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Checkbox, Icon, Link, TextInput, Tooltip, TooltipTrigger } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { ItemConfigurationCollectiblesMetadataResponse } from '@modules/clients/itemconfiguration';
import { DefaultMaxCollectiblePrice } from '../helper/UnifiedFeeSystemConstants';
import RegionalPricingPreviewPanel from './RegionalPricingPreviewPanel';

interface PricingProps {
  isBundle: boolean;
  isFree: boolean;
  is2dAsset?: boolean;
  isLimited: boolean;
  isOptOutRegionalPricing?: boolean;
  setIsOptOutRegionalPricing?: (isRegionalPricingEnabled: boolean) => void;
  priceOffset: number | undefined;
  setPriceOffset: (priceOffset: number) => void;
  optionalPriceFloor: number | undefined;
  setOptionalPriceFloor: (optionalPriceFloor: number) => void;
  itemTypeString: string;
  collectiblesMetadata?: ItemConfigurationCollectiblesMetadataResponse;
  priceFloor: number;
  priceFloorDisplayName: string;
  targetId: number;
  itemDetails?: RobloxItemConfigurationApiGetItemResponse;
  name: string;
  isRentableOptIn: boolean | undefined;
  rentalPricingData?: RobloxItemConfigurationApiRentalOption[];
  regionalRentalPricingData?: RobloxItemConfigurationApiModelsMarketplaceItemRegionalRentalPrice[];
  setShowTimedOptionsDialog: (show: boolean) => void;
}

const infoAdornment = (title: string) => (
  <Tooltip position='top-center' title={title} contentClassName='max-width-[280px]'>
    <TooltipTrigger asChild>
      <Icon
        name='icon-regular-circle-i'
        size='Small'
        className='content-muted cursor-pointer flex items-center'
      />
    </TooltipTrigger>
  </Tooltip>
);

const priceValue = (amount: number | string): ReactElement => (
  <div className='flex items-center gap-xsmall text-label-large'>
    <Icon name='icon-filled-robux' size='Large' />
    <span>{amount}</span>
  </div>
);

// TODO @mryumae: durables - pass wear time to pricing
function Pricing(props: PricingProps) {
  const {
    isBundle,
    isFree,
    is2dAsset = false,
    isLimited,
    isOptOutRegionalPricing = false,
    setIsOptOutRegionalPricing = () => {},
    priceOffset,
    setPriceOffset,
    optionalPriceFloor,
    setOptionalPriceFloor,
    itemTypeString,
    collectiblesMetadata,
    priceFloor,
    priceFloorDisplayName,
    targetId,
    itemDetails,
    name,
    isRentableOptIn,
    rentalPricingData,
    regionalRentalPricingData,
    setShowTimedOptionsDialog,
  } = props;
  const { translate } = useTranslation();
  const [isRegionalPricingPanelOpen, setIsRegionalPricingPanelOpen] = useState(false);

  // Returns the price floor type, which is used in
  // "Current Price Floor of {Type}"
  // todo: MKTPL-12007 - replace the regex with translated strings.
  const getPriceFloorType = () => {
    const formattedItemType = itemTypeString.replaceAll(/([A-Z])/g, ' $1').trim();
    if (collectiblesMetadata?.isGetPriceFloorEnabled && priceFloorDisplayName) {
      return priceFloorDisplayName;
    }
    return formattedItemType;
  };

  const maxCollectiblePrice =
    collectiblesMetadata?.maxCollectiblePrice ?? DefaultMaxCollectiblePrice;

  const getRentalPricingDisplayText = () => {
    if (rentalPricingData == null || rentalPricingData.length === 0) {
      return '';
    }

    const minPrice = Math.min(
      ...rentalPricingData.map((item) => item.priceInRobux ?? Infinity),
    ).toString();
    const maxPrice = Math.max(
      ...rentalPricingData
        .filter((item) => item.rentalDays !== undefined)
        .map((item) => item.priceInRobux ?? 0),
    ).toString();
    return `${minPrice} - ${maxPrice}`;
  };

  const learnMoreDescription = (message: string): ReactElement => (
    <div className='text-body-medium content-muted'>
      <span>{message}</span>{' '}
      <Link
        href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/dashboard/creations/pricing`}
        target='_blank'>
        {translate('Action.LearnMore')}
      </Link>
    </div>
  );

  const priceInputs = () => (
    <>
      <TextInput
        id='amountAbovePriceFloor'
        label={translate('Label.AmountAbovePriceFloor')}
        value={
          // oxlint-disable-next-line typescript-eslint/prefer-nullish-coalescing -- intentional falsy coalescing: 0 should render as an empty field
          (priceOffset || '').toString()
        }
        onChange={(event) => {
          const value = +event.target.value;
          if (value >= 0 && value <= maxCollectiblePrice) {
            setPriceOffset(value);
          }
        }}
        isDisabled={isFree}
        trailingIconNode={infoAdornment(translate('Message.PriceOffsetDescription'))}
      />
      <TextInput
        id='price floor'
        label={translate('Label.DoNotPriceBelow')}
        value={
          // oxlint-disable-next-line typescript-eslint/prefer-nullish-coalescing -- intentional falsy coalescing: 0 should render as an empty field
          (optionalPriceFloor || '').toString()
        }
        onChange={(event) => {
          const value = +event.target.value;
          if (value >= 0 && value <= maxCollectiblePrice) {
            setOptionalPriceFloor(value);
          }
        }}
        isDisabled={isFree}
        trailingIconNode={infoAdornment(translate('Message.OptionalPriceFloorDescription'))}
      />
    </>
  );

  const regionalPricingRow = (): ReactElement => (
    <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[32px]'>
      <div className='padding-right-[20px] flex flex-col gap-xsmall'>
        <div className='text-label-large'>{translate('Label.RegionalPricing')}</div>
        <div className='text-body-medium content-muted'>
          <span>{translate('Message.RegionalPricePreviewDescription')}</span>{' '}
          <Link as='button' variant='Inline' onClick={() => setIsRegionalPricingPanelOpen(true)}>
            {translate('Action.ViewDetails')}
          </Link>
        </div>
      </div>
      <div className='flex items-center'>
        <Checkbox
          size='Large'
          placement='Start'
          label={translate('Label.EnableRegionalPricing')}
          isChecked={!isOptOutRegionalPricing}
          onCheckedChange={(isChecked) => setIsOptOutRegionalPricing(!isChecked)}
        />
      </div>
    </div>
  );

  const get2DPricingUI = (): ReactElement => {
    return (
      <div>
        <div className='text-heading-medium'>{translate('Label.Pricing')}</div>
        <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[32px]'>
          <div className='padding-right-[20px] flex flex-col gap-xsmall'>
            <div className='text-label-large'>
              {translate('Label.CurrentTypePriceFloor', { type: getPriceFloorType() })}
            </div>
            {learnMoreDescription(translate('Message.ItemMinimumPrice'))}
          </div>
          <div className='flex items-center'>{priceValue(priceFloor)}</div>
        </div>

        <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[40px]'>
          <div className='padding-right-[64px] flex flex-col gap-xsmall'>
            <div className='text-label-large'>{translate('Label.PriceConfigurations')}</div>
            <div className='text-body-medium content-muted'>{translate('Message.SetPrice')}</div>
          </div>
          <div className='flex flex-col gap-medium'>{priceInputs()}</div>
        </div>

        <div className='grid large:[grid-template-columns:5fr_7fr] items-center gap-y-[16px] margin-top-[40px]'>
          <div className='text-label-large'>{translate('Label.ItemPriceTitle')}</div>
          <div className='flex flex-col gap-xxsmall'>
            {priceValue(
              Math.max(
                optionalPriceFloor ?? 1,
                priceOffset ? priceFloor + priceOffset : priceFloor,
              ),
            )}
            <div className='text-body-medium content-muted'>
              {translate('Label.PriceFloorBreakdown')}
            </div>
          </div>
        </div>

        {regionalPricingRow()}
      </div>
    );
  };

  return (
    <div>
      {is2dAsset ? (
        get2DPricingUI()
      ) : (
        <div className={isFree ? 'opacity-[0.24]' : undefined}>
          <div className='text-heading-medium'>{translate('Label.Pricing')}</div>

          <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[32px]'>
            <div className='padding-right-[20px] flex flex-col gap-xsmall'>
              <div className='text-label-large'>
                {translate('Label.CurrentTypePriceFloor', { type: getPriceFloorType() })}
              </div>
              {learnMoreDescription(translate('Message.ItemMinimumPrice'))}
            </div>
            <div className='flex items-center'>{priceValue(priceFloor)}</div>
          </div>

          <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[40px]'>
            <div className='padding-right-[64px] flex flex-col gap-xsmall'>
              <div className='text-label-large'>{translate('Label.PriceConfigurations')}</div>
              <div className='text-body-medium content-muted'>{translate('Message.SetPrice')}</div>
            </div>
            <div className='flex flex-col gap-medium'>{priceInputs()}</div>
          </div>

          {!isFree && (
            <div className='grid large:[grid-template-columns:5fr_7fr] items-center gap-y-[16px] margin-top-[40px]'>
              <div className='text-label-large'>{translate('Label.ItemPriceTitle')}</div>
              <div className='flex flex-col gap-xxsmall'>
                {priceValue(
                  Math.max(
                    optionalPriceFloor ?? 1,
                    priceOffset ? priceFloor + priceOffset : priceFloor,
                  ),
                )}
                <div className='text-body-medium content-muted'>
                  {translate('Label.PriceFloorBreakdown')}
                </div>
              </div>
            </div>
          )}

          {isRentableOptIn && (
            <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[32px]'>
              <div className='padding-right-[64px] flex flex-col gap-xsmall'>
                <div className='text-label-large'>{translate('Title.TimedOptions')}</div>
                <div className='text-body-medium content-muted'>
                  {translate('Label.BasedOnTheSalePrice')}
                </div>
              </div>
              <div className='flex items-center gap-xxsmall'>
                {priceValue(getRentalPricingDisplayText())}
                {/* oxlint-disable-next-line react/forbid-elements -- pre-existing raw button; Foundation migration is out of scope for the flag cleanup */}
                <button
                  type='button'
                  aria-label={translate('Title.TimedOptions')}
                  onClick={() => setShowTimedOptionsDialog(true)}
                  className='bg-none [border:none] padding-[0] margin-left-[8px] cursor-pointer flex items-center'>
                  <Icon name='icon-regular-circle-i' size='Medium' />
                </button>
              </div>
            </div>
          )}

          {!isLimited && collectiblesMetadata?.isRegionalPricingEnabled && regionalPricingRow()}
        </div>
      )}
      {isFree && (
        <div className='grid large:[grid-template-columns:5fr_7fr] gap-y-[16px] margin-top-[40px]'>
          <div className='text-label-large'>{translate('Label.ItemSalePriceToday')}</div>
          <div className='flex items-center text-label-large content-system-success'>
            {translate('Label.Free')}
          </div>
        </div>
      )}
      {isRegionalPricingPanelOpen && (
        <RegionalPricingPreviewPanel
          isOpen={isRegionalPricingPanelOpen}
          onClose={() => setIsRegionalPricingPanelOpen(false)}
          priceOffset={priceOffset}
          minimumPrice={optionalPriceFloor ?? 1}
          isBundle={isBundle}
          targetId={targetId}
          itemDetails={itemDetails}
          name={name}
          isLimited={isLimited}
          isRentableOptIn={isRentableOptIn}
          regionalRentalPricingData={regionalRentalPricingData}
        />
      )}
    </div>
  );
}

export default Pricing;
