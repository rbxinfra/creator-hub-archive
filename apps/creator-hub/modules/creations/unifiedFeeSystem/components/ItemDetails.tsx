import { useCallback } from 'react';
import type {
  RobloxItemConfigurationApiCollectiblesMetadataResponse,
  RobloxItemConfigurationApiGetItemResponse,
} from '@rbx/client-itemconfiguration/v1';
import {
  RobloxItemConfigurationApiAssetDetailsAssetTypeEnum,
  RobloxItemConfigurationApiBundleDetailsBundleTypeEnum,
} from '@rbx/client-itemconfiguration/v1';
import { useFlag } from '@rbx/flags';
import { Icon, TextArea, TextInput, Toggle } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { ThumbnailTypes, ReturnPolicy } from '@rbx/thumbnails';
import { Chip, Tooltip } from '@rbx/ui';
import { enableCoreContentGatedBanner } from '@generated/flags/avatarMarketplace';
import {
  itemTypeToThumbnailType,
  itemTypeToReturnPolicyType,
  Asset,
  assetTypeToItemType,
} from '@modules/miscellaneous/common';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { BundleType } from '../../avatarItem/constants/avatarItemConstants';
import ItemThumbnail from '../../common/components/ItemThumbnail';
import ScheduleReleaseToggle from '../../itemConfiguration/components/ScheduleReleaseToggle';
import { getItemTypeIcon } from '../helper/itemTypeIcons';
import { mapAssetTypeToString, mapBundleTypeToString } from '../helper/UnifiedFeeSystemConstants';
import type { AgreementWindow } from '../helper/UnifiedFeeSystemHelper';
import { getTaxonomyDisplayName } from '../helper/UnifiedFeeSystemHelper';
import CoreContentGatedBanner from './CoreContentGatedBanner';
import MarketplaceVisibilityBanner from './MarketplaceVisibilityBanner';

interface ItemDetailsProps {
  cannotBeSold: boolean;
  isBundle: boolean;
  isCollectible: boolean;
  isOnSale: boolean;
  setIsOnSale: (isOnSale: boolean) => void;
  name: string;
  setName: (name: string) => void;
  description: string;
  setDescription: (description: string) => void;
  targetId: number;
  itemDetails?: RobloxItemConfigurationApiGetItemResponse;
  setStartDate: (date: Date | null) => void;
  startDate: Date | null;
  setEndDate: (date: Date | null) => void;
  endDate: Date | null;
  collectiblesMetadata: RobloxItemConfigurationApiCollectiblesMetadataResponse | undefined;
  scheduledSaleChanged: boolean;
  setScheduledSaleChanged: (scheduledSaleChanged: boolean) => void;
  isHd?: boolean;
  /** The linked/selected license agreement's sale window, if any. */
  agreementWindow?: AgreementWindow;
  /** Disables the off-to-on transition — the agreement can no longer carry a sale. Turning off
   * (delisting) always stays allowed, even once blocked. */
  isLicensedSaleBlocked?: boolean;
  /** Whether the instant (non-scheduled) on-sale toggle is allowed; delisting is always allowed. */
  canImmediateOnSale?: boolean;
  /** Locks approval-gated fields (name, description) while an IP holder approval is active. */
  isApprovalLocked?: boolean;
}

function ItemDetails(props: ItemDetailsProps) {
  const { translate } = useTranslation();
  const {
    cannotBeSold,
    isBundle,
    isCollectible,
    isOnSale,
    setIsOnSale,
    name,
    setName,
    description,
    setDescription,
    targetId,
    itemDetails,
    setStartDate,
    startDate,
    setEndDate,
    endDate,
    collectiblesMetadata,
    scheduledSaleChanged,
    setScheduledSaleChanged,
    isHd,
    agreementWindow,
    isLicensedSaleBlocked = false,
    canImmediateOnSale = true,
    isApprovalLocked = false,
  } = props;
  const { value: isCoreContentGatedBannerEnabled } = useFlag(enableCoreContentGatedBanner);

  const mappedAssetType = mapAssetTypeToString(
    itemDetails?.item?.marketplaceItemDetails?.assetDetails?.assetType ??
      RobloxItemConfigurationApiAssetDetailsAssetTypeEnum.NUMBER_0,
  );
  const assetType = isValidEnumValue(Asset, mappedAssetType) ? mappedAssetType : Asset.Hat;
  const apiBundleType =
    itemDetails?.item?.marketplaceItemDetails?.bundleDetails?.bundleType ??
    RobloxItemConfigurationApiBundleDetailsBundleTypeEnum.NUMBER_0;
  const bundleType = mapBundleTypeToString(apiBundleType);
  const itemType = isBundle ? bundleType : assetType;
  const itemTypeIcon = isBundle
    ? isValidEnumValue(BundleType, apiBundleType)
      ? getItemTypeIcon(apiBundleType)
      : undefined
    : getItemTypeIcon(assetType);
  const itemTypeThumbnail = isBundle
    ? assetTypeToItemType[Asset.Hat]
    : assetTypeToItemType[assetType];
  const isGroup = itemDetails && itemDetails?.item?.creator?.group !== undefined;

  const onSaleToggle = useCallback(() => {
    if (cannotBeSold) {
      return (
        <div className='flex items-center'>
          <span className='text-body-medium content-muted'>{translate('Label.CannotBeSold')}</span>
          <Icon name='icon-regular-circle-i' size='Small' className='margin-left-[5px]' />
        </div>
      );
    }
    if (!collectiblesMetadata?.isScheduledPublishingEnabled) {
      return (
        <Toggle
          label={translate('Label.OnSale')}
          placement='Start'
          size='Medium'
          aria-label={translate('Label.OnSale')}
          isChecked={isOnSale}
          onCheckedChange={() => setIsOnSale(!isOnSale)}
          isDisabled={!isOnSale && (isLicensedSaleBlocked || !canImmediateOnSale)}
        />
      );
    }

    return (
      <ScheduleReleaseToggle
        isOnSale={isOnSale}
        setIsOnSale={setIsOnSale}
        scheduledSaleChanged={scheduledSaleChanged}
        setScheduledSaleChanged={setScheduledSaleChanged}
        collectiblesMetadata={collectiblesMetadata}
        setStartDate={setStartDate}
        setEndDate={setEndDate}
        startDate={startDate}
        endDate={endDate}
        isCollectible={isCollectible}
        agreementWindow={agreementWindow}
        isLicensedSaleBlocked={isLicensedSaleBlocked}
        canImmediateOnSale={canImmediateOnSale}
      />
    );
  }, [
    agreementWindow,
    canImmediateOnSale,
    cannotBeSold,
    collectiblesMetadata,
    endDate,
    isCollectible,
    isLicensedSaleBlocked,
    isOnSale,
    scheduledSaleChanged,
    setEndDate,
    setIsOnSale,
    setScheduledSaleChanged,
    setStartDate,
    startDate,
    translate,
  ]);

  const isTaxonomyChanged =
    itemDetails?.item?.taxonomyDetails?.dpfTaxonomyIsDefaultTaxonomy === false;
  const taxonomyDisplayName = getTaxonomyDisplayName(
    itemDetails?.item?.taxonomyDetails?.dpfTaxonomyName ?? '',
    translate,
  );

  const showMarketplaceVisibilityBanner =
    itemDetails?.item?.discoverabilityDetails?.isDiscoverabilityReduced;

  const showCoreContentGatedBanner =
    isCoreContentGatedBannerEnabled &&
    itemDetails?.item?.discoverabilityDetails?.isCoreContentGated;

  return (
    <div>
      {showMarketplaceVisibilityBanner && (
        <div className='margin-bottom-[16px]'>
          <MarketplaceVisibilityBanner />
        </div>
      )}
      {showCoreContentGatedBanner && (
        <div className='margin-bottom-[16px]'>
          <CoreContentGatedBanner />
        </div>
      )}
      <div
        className={`flex wrap items-center justify-between gap-y-[16px] large:grid large:gap-medium large:[grid-template-columns:3fr_8fr] ${
          !collectiblesMetadata?.isScheduledPublishingEnabled
            ? 'margin-bottom-[16px]'
            : 'margin-bottom-[32px]'
        }`}>
        <div className='text-display-small'>{translate('Label.ManageItem')}</div>
        <div className='flex items-center justify-between gap-small'>
          <div className='flex items-center gap-small max-large:[display:none]'>
            <Tooltip title={translate('Label.ItemTypeDescription')} placement='top'>
              <Chip
                icon={
                  itemTypeIcon && (
                    <span className='flex padding-left-xsmall'>
                      <Icon name={itemTypeIcon} size='Small' />
                    </span>
                  )
                }
                variant='outlined'
                color='secondary'
                label={translate(`Label.${itemType}`)}
              />
            </Tooltip>
            {isTaxonomyChanged && taxonomyDisplayName && (
              <Chip variant='outlined' color='secondary' label={taxonomyDisplayName} />
            )}
            {isHd && (
              <Tooltip title={translate('Label.HDDescription')} placement='top'>
                <Chip variant='outlined' color='secondary' label={translate('Label.HD')} />
              </Tooltip>
            )}
          </div>
          <span className='flex items-center'>{onSaleToggle()}</span>
        </div>
      </div>
      <div className='grid gap-medium large:[grid-template-columns:3fr_8fr]'>
        <div>
          <div className='width-full max-width-[248px]'>
            <ItemThumbnail
              containerClass='block width-full radius-medium'
              moderatedContainerClass='relative block width-full radius-medium'
              type={
                isBundle
                  ? ThumbnailTypes.bundleThumbnail
                  : itemTypeToThumbnailType[itemTypeThumbnail]
              }
              targetId={targetId}
              bundleModerationStatus={itemDetails?.item?.moderationStatus}
              returnPolicy={
                isGroup ? ReturnPolicy.PlaceHolder : itemTypeToReturnPolicyType[itemTypeThumbnail]
              }
              alt={itemDetails?.item?.name ?? ''}
              isPendingNewTarget={false}
            />
          </div>
        </div>
        <div className='flex flex-col gap-medium'>
          <TextInput
            id='name'
            label={translate('Label.ItemName')}
            maxLength={50}
            value={name}
            isDisabled={isApprovalLocked}
            onChange={(event) => setName(event.target.value)}
            helperText={`${name.length}/50`}
          />
          <TextArea
            id='description'
            label={translate('Label.ItemDescription')}
            textareaClassName='[resize:none] [field-sizing:content]'
            maxLength={1000}
            value={description}
            isDisabled={isApprovalLocked}
            onChange={(event) => setDescription(event.target.value)}
            helperText={`${description.length}/1000`}
            hasError={!description}
            aria-invalid={!description}
          />
        </div>
      </div>
    </div>
  );
}

export default ItemDetails;
