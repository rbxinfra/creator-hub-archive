import { useMemo, useState } from 'react';
import Link from 'next/link';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import { Button, Icon, Radio, RadioGroup, TextInput, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import type { ItemConfigurationCollectiblesMetadataResponse } from '@modules/clients/itemconfiguration';
import { Item as ItemType } from '@modules/miscellaneous/common';
import { useSettings } from '@modules/settings/SettingsProvider/SettingsProvider';
import AddVariantDialog from '../../itemConfiguration/components/AddVariantDialog';
import type { DurationOptionsEnum } from '../helper/UnifiedFeeSystemConstants';
import { mapDurationToString } from '../helper/UnifiedFeeSystemConstants';
import LicensePicker, { type LicensePickerProps } from './LicensePicker';

interface ItemAttributesPostPublishProps {
  isLimited: boolean;
  quantity?: number;
  setQuantity?: (quantity: number) => void;
  originalQuantity?: number;
  limit: number | undefined;
  setLimit: (limit: number) => void;
  initialLimit: number | undefined;
  isFree: boolean;
  isResellable: boolean;
  setIsResellable: (isResellable: boolean) => void;
  originalIsResellable: boolean;
  collectiblesMetadata?: ItemConfigurationCollectiblesMetadataResponse;
  wearTime: DurationOptionsEnum;
  isBundle: boolean;
  isDurableType: boolean;
  itemId: number;
  enableItemAttributes: boolean;
  isRestockEnabled: boolean;
  hasBeenRestocked: boolean;
  restockIneligibilityReason?: string;
  maxRestockQuantityPerOp?: number;
  resaleUnlockTime?: string;
  restockingFee?: number;
  isRentableType: boolean;
  isRentableOptIn: boolean | undefined;
  setIsRentableOptIn: (isRentableOptIn: boolean) => void;
  /** License picker props; rendered as the first row when present. Null when licensing is off. */
  licensePickerProps?: LicensePickerProps | null;
}
function ItemAttributesPostPublish(props: ItemAttributesPostPublishProps) {
  const {
    isLimited,
    quantity,
    setQuantity,
    originalQuantity,
    limit,
    setLimit,
    initialLimit,
    isFree,
    isResellable,
    setIsResellable,
    originalIsResellable,
    collectiblesMetadata,
    wearTime,
    isBundle,
    isDurableType,
    itemId,
    enableItemAttributes,
    isRestockEnabled,
    hasBeenRestocked,
    restockIneligibilityReason,
    maxRestockQuantityPerOp,
    resaleUnlockTime,
    isRentableType,
    isRentableOptIn,
    setIsRentableOptIn,
    licensePickerProps,
  } = props;
  const { translate } = useTranslation();
  const { settings } = useSettings();
  const isRentablesEnabled = settings?.enableRentables;

  const [showAddVariantDialog, setShowAddVariantDialog] = useState(false);
  const [stashedQuantity, setStashedQuantity] = useState<number | undefined>(undefined);

  // True while the post-restock resale lock is still active (resaleUnlockTime > now).
  // resaleUnlockTime is derived from lastRestockedTime + duration, so it being defined
  // already implies the item has been restocked — no need to check hasBeenRestocked separately.
  const resaleLocked = resaleUnlockTime !== undefined && new Date(resaleUnlockTime) > new Date();

  const helperText = useMemo(() => {
    if (limit !== undefined && initialLimit !== undefined && limit < initialLimit) {
      return translate('Label.LimitHelperUnder', {
        initialLimit: initialLimit.toString(),
      });
    }

    if (isLimited && limit !== undefined && quantity !== undefined && limit > quantity) {
      return translate('Label.LimitHelperQuantity');
    }

    if (limit !== undefined && limit > 500) {
      return translate('Label.LimitHelperQuota');
    }

    return '';
  }, [initialLimit, isLimited, limit, quantity, translate]);

  // Whether the restock quantity field should show an error: either the quantity was lowered
  // below the original, or the requested restock exceeds the per-operation cap.
  const quantityBelowOriginal =
    quantity !== undefined && originalQuantity !== undefined && quantity < originalQuantity;
  const quantityExceedsPerOpCap =
    maxRestockQuantityPerOp !== undefined &&
    quantity !== undefined &&
    originalQuantity !== undefined &&
    quantity - originalQuantity > maxRestockQuantityPerOp;
  const quantityAboveOriginal =
    quantity !== undefined && originalQuantity !== undefined && quantity > originalQuantity;

  const quantityFieldHasError = quantityBelowOriginal || quantityExceedsPerOpCap;

  const quantityFieldHelperText = quantityBelowOriginal
    ? translate('Message.QuantityCanOnlyIncrease')
    : quantityExceedsPerOpCap
      ? translate('Message.RestockExceedsPerOpCap', {
          max: (maxRestockQuantityPerOp ?? 0).toString(),
        })
      : quantityAboveOriginal
        ? translate('Message.RestockAddingUnits', {
            count: ((quantity ?? 0) - (originalQuantity ?? 0)).toString(),
          })
        : '';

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
      <div className='flex flex-col gap-[24px] margin-top-[16px]'>
        {licensePickerProps ? <LicensePicker {...licensePickerProps} /> : null}
        <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
          <div className='text-label-large'>{translate('Label.Availability')}</div>
          <div className='text-body-large'>
            {isLimited ? translate('Label.Limited') : translate('Label.NonLimited')}
          </div>
        </div>

        {isRentablesEnabled && isRentableType && !isLimited && (
          <div
            className={`grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr] ${isLimited ? 'content-muted' : ''} ${enableItemAttributes ? '' : 'opacity-[0.24]'}`}>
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
              />
            </div>
          </div>
        )}

        {isDurableType && !isLimited && (
          <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
            <div className='flex flex-col gap-xsmall'>
              {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- TODO @mryumae: replace with translation */}
              <div className='text-label-large'>Lorem ipsum</div>
              {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- TODO @mryumae: replace with translation */}
              <div className='text-body-medium content-muted'>Lorem ipsum</div>
            </div>
            <div className='flex items-center'>
              <span className='text-body-large'>
                {translate(`Action.${mapDurationToString(wearTime)}`)}
              </span>
              <Button
                variant='Standard'
                className='margin-left-[16px]'
                onClick={() => setShowAddVariantDialog(true)}>
                {/* oxlint-disable-next-line rbx/no-hardcoded-translation-string -- TODO @mryumae: replace with translation */}
                Lorem ipsum
              </Button>
            </div>
          </div>
        )}

        {isLimited && (
          <>
            <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
              <div className='flex flex-col gap-xsmall'>
                <div className='text-label-large'>{translate('Label.Quantity')}</div>
                {isRestockEnabled && isResellable ? (
                  <div className='text-body-medium content-muted'>
                    {translate('Message.RestockDisabledResellable')}
                  </div>
                ) : !isRestockEnabled && restockIneligibilityReason ? (
                  <div className='text-body-medium content-muted'>
                    {restockIneligibilityReason
                      ? translate(`Message.RestockIneligible.${restockIneligibilityReason}`)
                      : translate('Message.ItemNotEligibleForRestocking')}
                  </div>
                ) : null}
              </div>
              <div>
                {isRestockEnabled && !isResellable ? (
                  <TextInput
                    id='quantity'
                    label={translate('Label.Quantity')}
                    value={quantity?.toString() ?? ''}
                    hasError={quantityFieldHasError}
                    error={quantityFieldHasError ? quantityFieldHelperText : undefined}
                    helperText={
                      !quantityFieldHasError ? quantityFieldHelperText || undefined : undefined
                    }
                    onChange={(event) => {
                      const value = +event.target.value;
                      if (setQuantity && !Number.isNaN(value) && value >= 0) {
                        setQuantity(value);
                      }
                    }}
                  />
                ) : (
                  <span className='text-body-large'>{quantity}</span>
                )}
              </div>
            </div>

            <div className='grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr]'>
              <div className='text-label-large'>{translate('Label.LimitCopiesPerUser')}</div>
              <div>
                {initialLimit ? (
                  <TextInput
                    id='limit'
                    label={translate('Label.LimitOptional')}
                    isDisabled={!isLimited}
                    value={limit?.toString() ?? ''}
                    hasError={
                      (limit !== undefined && initialLimit !== undefined && limit < initialLimit) ||
                      (isLimited &&
                        limit !== undefined &&
                        quantity !== undefined &&
                        limit > quantity) ||
                      (limit !== undefined && limit > 500)
                    }
                    error={helperText || undefined}
                    onChange={(event) => setLimit(+event.target.value)}
                  />
                ) : (
                  <span className='text-body-large'>{translate('Label.NoLimit')}</span>
                )}
              </div>
            </div>
            <div
              className={`grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr] ${enableItemAttributes ? '' : 'opacity-[0.24]'}`}>
              <div className='text-label-large'>{translate('Label.FreeItem')}</div>
              <div className='text-body-large'>
                {isFree ? translate('Action.Yes') : translate('Action.No')}
              </div>
            </div>

            <div
              className={`grid items-center gap-y-[16px] large:[grid-template-columns:5fr_7fr] ${enableItemAttributes ? '' : 'opacity-[0.24]'}`}>
              <div className='flex flex-col gap-xsmall'>
                <div className='text-label-large'>{translate('Label.Resellable')}</div>
                <div className='text-body-medium content-muted'>
                  {translate('Message.ResaleEligibility')}
                </div>
              </div>
              {isLimited && !originalIsResellable ? (
                <div>
                  <RadioGroup
                    orientation='horizontal'
                    className='!flex-row gap-x-large'
                    size='Medium'
                    isDisabled={
                      resaleLocked || collectiblesMetadata?.isResellabilityEnabled === false
                    }
                    value={resaleLocked ? 'no' : isResellable ? 'yes' : 'no'}
                    onValueChange={(value) => {
                      const enableResale = value === 'yes';
                      setIsResellable(enableResale);
                      if (!setQuantity) {
                        return;
                      }
                      if (enableResale) {
                        setStashedQuantity(quantity);
                        if (originalQuantity !== undefined) {
                          setQuantity(originalQuantity);
                        }
                      } else if (stashedQuantity !== undefined) {
                        setQuantity(stashedQuantity);
                      }
                    }}>
                    <Radio value='no' label={translate('Action.No')} aria-label='resellable-no' />
                    <Radio
                      value='yes'
                      label={translate('Action.Yes')}
                      aria-label='resellable-yes'
                    />
                  </RadioGroup>
                  {resaleLocked && (
                    <div className='flex items-center content-system-warning text-body-medium margin-top-[5px]'>
                      <Icon
                        name='icon-filled-triangle-exclamation'
                        size='Small'
                        className='margin-right-[5px]'
                      />
                      {translate('Message.ResaleLockedUntil', {
                        unlockAt: new Date(resaleUnlockTime ?? '').toLocaleString(),
                      })}
                    </div>
                  )}
                  {!resaleLocked && isResellable && (isRestockEnabled || hasBeenRestocked) && (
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
              ) : (
                <div className='text-body-large'>
                  {isResellable ? translate('Action.Yes') : translate('Action.No')}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {isDurableType && (
        <AddVariantDialog
          showAddVariantDialog={showAddVariantDialog}
          setShowAddVariantDialog={setShowAddVariantDialog}
          itemType={isBundle ? ItemType.Bundle : ItemType.CatalogAsset}
          itemId={itemId}
        />
      )}
    </div>
  );
}

export default ItemAttributesPostPublish;
