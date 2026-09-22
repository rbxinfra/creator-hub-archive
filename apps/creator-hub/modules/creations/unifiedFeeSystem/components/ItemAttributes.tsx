import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import {
  Icon,
  Link,
  OptionSelector,
  Radio,
  RadioGroup,
  TextInput,
  Toggle,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import type { ItemConfigurationCollectiblesMetadataResponse } from '@modules/clients/itemconfiguration';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import type { DurationOptionsEnum } from '../helper/UnifiedFeeSystemConstants';
import { mapDurationToString, DurationOptions } from '../helper/UnifiedFeeSystemConstants';
import LicensePicker, { type LicensePickerProps } from './LicensePicker';

const isDurationOption = (value: string): value is DurationOptionsEnum =>
  (DurationOptions as readonly string[]).includes(value);

interface ItemAttributesProps {
  isBundle: boolean;
  isLimited: boolean;
  setIsLimited: (isLimited: boolean) => void;
  quantity: number | undefined;
  setQuantity: (quantity: number | undefined) => void;
  limit: number | undefined;
  setLimit: (limit: number | undefined) => void;
  isFree: boolean;
  setIsFree: (isFree: boolean) => void;
  setPriceOffset: (priceOffset: number | undefined) => void;
  setOptionalPriceFloor: (optionalPriceFloor: number | undefined) => void;
  isResellable: boolean;
  setIsResellable: (isResellable: boolean) => void;
  collectiblesMetadata?: ItemConfigurationCollectiblesMetadataResponse;
  wearTime: DurationOptionsEnum;
  setWearTime: (wearTime: DurationOptionsEnum) => void;
  usedWearTimes: DurationOptionsEnum[];
  isDurableType: boolean;
  isCollectible: boolean;
  isRentableType: boolean;
  isRentableOptIn: boolean | undefined;
  setIsRentableOptIn: (isRentableOptIn: boolean) => void;
  /** License picker props; rendered as the first row when present. Null when licensing is off. */
  licensePickerProps?: LicensePickerProps | null;
  /** True for 2D/Classic assets (TShirt/Shirt/Pants) — only the License Picker row applies. */
  is2dAsset?: boolean;
  /** The selected license agreement's terms disallow reselling (UCP-1793/UCP-1794). */
  resaleDisallowedByAgreement?: boolean;
}

function ItemAttributes(props: ItemAttributesProps) {
  const {
    isBundle,
    isLimited,
    setIsLimited,
    quantity,
    setQuantity,
    limit,
    setLimit,
    isFree,
    setIsFree,
    setPriceOffset,
    setOptionalPriceFloor,
    isResellable,
    setIsResellable,
    collectiblesMetadata,
    wearTime,
    setWearTime,
    usedWearTimes,
    isDurableType,
    isCollectible,
    isRentableType,
    isRentableOptIn,
    setIsRentableOptIn,
    licensePickerProps,
    is2dAsset = false,
    resaleDisallowedByAgreement = false,
  } = props;
  const intl = useTranslation();
  const { translate } = intl;
  // Message.ResaleDisallowedByAgreement isn't registered under this component's namespace
  // (CreatorDashboard.ConfigureItem) yet — see the translation manifest in the PR description.
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const { settings } = useSettings();

  // Only show "Non-limited" for availability if publishing a variant and the item has been published before
  const displayNonLimited = isDurableType && !isLimited && isCollectible;
  const isRentablesEnabled = settings?.enableRentables;

  const quantityHasError = isLimited && (!quantity || (!isFree && quantity > 3000));
  const quantityErrorMessage =
    isLimited && !isFree && (!quantity || quantity > 3000)
      ? translate('Message.LimitedItemQuantityRange')
      : undefined;
  const limitHasError = (limit ?? 0) > (quantity ?? 0) || (limit ?? 0) > 500;

  return (
    <div>
      <div className='flex justify-between items-center'>
        <div className='text-heading-medium'>{translate('Label.ItemAttributes')}</div>
        <Link
          href={`${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/art/marketplace/marketplace-fees-and-commissions#limiteds`}
          target='_blank'>
          {translate('Action.LearnMore')}
        </Link>
      </div>
      <div className='flex flex-col gap-[24px] margin-top-[32px]'>
        {licensePickerProps ? <LicensePicker {...licensePickerProps} /> : null}
        {!is2dAsset && (
          <>
            <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
              <div className='text-label-large'>{translate('Label.Availability')}</div>
              {displayNonLimited ? (
                <div className='text-body-large'>
                  {isLimited ? translate('Label.Limited') : translate('Label.NonLimited')}
                </div>
              ) : (
                <div className='flex gap-medium' role='radiogroup' aria-label='availability'>
                  <OptionSelector
                    layout='Vertical'
                    size='Medium'
                    type='Checkmark'
                    label={translate('Label.NonLimited')}
                    description={translate('Label.UnlimitedQuantity')}
                    isSelected={!isLimited}
                    onSelect={() => {
                      setIsLimited(false);
                      setQuantity(undefined);
                      setLimit(undefined);
                      setIsFree(false);
                      setIsResellable(false);
                    }}
                  />
                  <OptionSelector
                    layout='Vertical'
                    size='Medium'
                    type='Checkmark'
                    label={translate('Label.Limited')}
                    description={translate('Label.FixedQuantity')}
                    isSelected={isLimited}
                    isDisabled={
                      isBundle &&
                      !collectiblesMetadata?.isLimitedCollectibleBundlesPublishingEnabled
                    }
                    onSelect={() => setIsLimited(true)}
                  />
                </div>
              )}
            </div>

            {isRentablesEnabled && isRentableType && !isLimited && (
              <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
                <div className='flex flex-col gap-xsmall'>
                  <div className='text-label-large'>{translate('Title.TimedOptions')}</div>
                  <div className='text-body-medium content-muted'>
                    {translate('Description.TimedOptions')}
                  </div>
                </div>
                <div>
                  <Toggle
                    label=''
                    size='Medium'
                    placement='Start'
                    isChecked={isRentableOptIn ?? false}
                    onCheckedChange={setIsRentableOptIn}
                    aria-label='rentable toggle'
                    isDisabled={isLimited}
                  />
                </div>
              </div>
            )}

            {isDurableType && (
              <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
                <div className='flex flex-col gap-xsmall'>
                  {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- TODO @mryumae: replace with translation */}
                  <div className='text-label-large'>Lorem ipsum</div>
                  {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- TODO @mryumae: replace with translation */}
                  <div className='text-body-medium content-muted'>Lorem ipsum</div>
                </div>
                <div>
                  <RadioGroup
                    orientation='horizontal'
                    className='!flex-row gap-x-large'
                    size='Medium'
                    value={wearTime}
                    onValueChange={(value) => {
                      if (isDurationOption(value)) {
                        setWearTime(value);
                      }
                    }}>
                    {DurationOptions.map((option) => (
                      <Radio
                        key={option}
                        value={option}
                        isDisabled={usedWearTimes.includes(option) || isLimited}
                        label={translate(`Action.${mapDurationToString(option)}`)}
                        aria-label={`wearTime-${option.toLowerCase()}`}
                      />
                    ))}
                  </RadioGroup>
                </div>
              </div>
            )}

            {isLimited ? (
              <>
                <div className='grid gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
                  <div className='flex flex-col gap-xsmall'>
                    {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- pre-existing; should use translate('Label.Quantity') */}
                    <div className='text-label-large'>Quantity</div>
                    <div className='text-body-medium content-muted'>
                      {translate('Message.TotalStockAvailable')}
                    </div>
                  </div>
                  <div>
                    <TextInput
                      id='quantity'
                      label={translate('Label.QuantityAvailable')}
                      isDisabled={!isLimited}
                      value={isLimited ? (quantity?.toString() ?? '') : ''}
                      hasError={quantityHasError}
                      error={quantityErrorMessage}
                      onChange={(event) => {
                        const value = +event.target.value;
                        if (value >= 0 && value <= 1000000) {
                          setQuantity(value);
                        }
                      }}
                    />
                  </div>
                </div>

                <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
                  <div className='text-label-large'>{translate('Label.LimitCopiesPerUser')}</div>
                  <div>
                    <TextInput
                      id='limit'
                      label={translate('Label.LimitOptional')}
                      isDisabled={!isLimited}
                      hasError={limitHasError}
                      value={isLimited && (limit ?? 0) > 0 ? (limit?.toString() ?? '') : ''}
                      error={limitHasError ? translate('Label.LimitHelperQuantity') : undefined}
                      onChange={(event) => {
                        const value = +event.target.value;
                        if (value >= 0) {
                          setLimit(value);
                        }
                      }}
                    />
                  </div>
                </div>

                <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
                  <div className='flex flex-col gap-xsmall'>
                    <div className='text-label-large'>{translate('Label.FreeItem')}</div>
                    {isBundle && (
                      <div className='text-body-medium content-muted'>
                        {translate('Message.BundleCannotBeFree')}
                      </div>
                    )}
                  </div>
                  <div>
                    <RadioGroup
                      orientation='horizontal'
                      className='!flex-row gap-x-large'
                      size='Medium'
                      isDisabled={!isLimited || (isLimited && isBundle)}
                      value={isFree ? 'yes' : 'no'}
                      onValueChange={(value) => {
                        setIsFree(value === 'yes');
                        if (value === 'yes') {
                          setPriceOffset(undefined);
                          setOptionalPriceFloor(undefined);
                        }
                      }}>
                      <Radio value='no' label={translate('Action.No')} aria-label='free-item-no' />
                      <Radio
                        value='yes'
                        label={translate('Action.Yes')}
                        aria-label='free-item-yes'
                      />
                    </RadioGroup>
                  </div>
                </div>

                <div className='grid items-start gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
                  <div className='flex flex-col gap-xsmall'>
                    <div className='text-label-large'>{translate('Label.Resellable')}</div>
                    <div className='text-body-medium content-muted'>
                      {translate('Message.ResaleEligibility')}
                    </div>
                  </div>
                  <div>
                    <RadioGroup
                      orientation='horizontal'
                      className='!flex-row gap-x-large'
                      size='Medium'
                      isDisabled={
                        !isLimited ||
                        collectiblesMetadata?.isResellabilityEnabled === false ||
                        resaleDisallowedByAgreement
                      }
                      value={resaleDisallowedByAgreement ? 'no' : isResellable ? 'yes' : 'no'}
                      onValueChange={(value) => setIsResellable(value === 'yes')}>
                      <Radio value='no' label={translate('Action.No')} aria-label='resellable-no' />
                      <Radio
                        value='yes'
                        label={translate('Action.Yes')}
                        aria-label='resellable-yes'
                      />
                    </RadioGroup>
                    {resaleDisallowedByAgreement && (
                      <div className='flex items-center gap-xsmall radius-medium bg-shift-200 padding-[12px] margin-top-medium margin-bottom-small'>
                        <Icon
                          name='icon-filled-lock-closed'
                          size='Small'
                          className='content-muted shrink-0'
                        />
                        <span className='text-body-medium content-default'>
                          {tPendingTranslation(
                            'This agreement has not allowed resale of licensed items',
                            "Message shown under the Resellable toggle when the selected license agreement's terms disallow reselling",
                            translationKey(
                              'Message.ResaleDisallowedByAgreement',
                              TranslationNamespace.ConfigureItem,
                            ),
                          )}
                        </span>
                      </div>
                    )}
                    {!resaleDisallowedByAgreement && isFree && isResellable && (
                      <div className='flex items-center content-system-warning text-body-medium margin-top-[5px]'>
                        <Icon
                          name='icon-filled-triangle-exclamation'
                          size='Small'
                          className='margin-right-[5px]'
                        />
                        {translate('Message.ResaleWarningLosesRestock')}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

export default ItemAttributes;
