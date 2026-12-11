import type { ReactElement } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  RobloxItemConfigurationApiGetItemResponse,
  RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum,
} from '@rbx/client-itemconfiguration/v1';
import { V1PermissionsActionAllowedForItemTypeGetActionEnum } from '@rbx/client-itemconfiguration/v1';
import { uuidService } from '@rbx/core';
import { getProductionCreatorHubUrl } from '@rbx/env-utils';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
  Divider,
  Icon,
  IconButton,
  Link,
} from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import { useAuthentication } from '@modules/authentication/providers';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import tryParseResponseError from '@modules/clients/utils/tryParseResponseError';
import type { Asset } from '@modules/miscellaneous/common';
import { Item as ItemType } from '@modules/miscellaneous/common';
import {
  MARKETPLACE_POLICY,
  PUBLISHING_ADVANCE,
  ROBLOX_COMMUNITY_STANDARDS,
} from '@modules/miscellaneous/common/constants/linkConstants';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import { buildPublishCollectiblePayload } from '../helper/approvalContentBodyMapper';
import type { DurationOptionsEnum } from '../helper/UnifiedFeeSystemConstants';
import {
  PUBLISHING_ADVANCE_THRESHOLD,
  SaleLocationEnum,
} from '../helper/UnifiedFeeSystemConstants';
import type { AgreementWindow } from '../helper/UnifiedFeeSystemHelper';
import { getConfigurePageUrl, getIsDurableType } from '../helper/UnifiedFeeSystemHelper';
import { useGetCollectiblePublishingFees } from '../hooks/useGetCollectiblePublishingFees';
import type { ApprovalViewState } from './ApprovalStatusBanner';

// CollectibleErrors 152-156 from Roblox.ItemConfiguration.Api.Enums.CollectibleErrors
const APPROVAL_PUBLISH_ERROR_CODES: ReadonlySet<number> = new Set([152, 153, 154, 155, 156]);

const formatPublishingFees = (fees: number | undefined) => {
  return fees ? fees.toString().replaceAll(/\B(?=(\d{3})+(?!\d))/g, ',') : '-';
};

const renderDetailRow = (label: React.ReactNode, value: React.ReactNode): ReactElement => (
  <>
    <div className='grid items-center padding-[16px] [grid-template-columns:1fr_1fr]'>
      <span className='text-body-medium'>{label}</span>
      <span className='text-body-medium content-muted flex min-width-0 flex-col'>{value}</span>
    </div>
    <Divider />
  </>
);

const marketplacePolicyLink = {
  opening: 'policyLinkStart',
  closing: 'policyLinkEnd',
  content: function PolicyLinkContent(chunks: React.ReactNode) {
    return (
      <Link href={MARKETPLACE_POLICY} target='_blank'>
        {chunks}
      </Link>
    );
  },
};

const communityStandardsLink = {
  opening: 'standardsLinkStart',
  closing: 'standardsLinkEnd',
  content: function StandardsLinkContent(chunks: React.ReactNode) {
    return (
      <Link href={ROBLOX_COMMUNITY_STANDARDS} target='_blank'>
        {chunks}
      </Link>
    );
  },
};

const publishingAdvanceLink = {
  opening: 'publishingAdvanceLinkStart',
  closing: 'publishingAdvanceLinkEnd',
  content: function PublishingAdvanceLinkContent(chunks: React.ReactNode) {
    return (
      <Link href={PUBLISHING_ADVANCE} target='_blank'>
        {chunks}
      </Link>
    );
  },
};

interface PublishPanelProps {
  isOnSale: boolean;
  itemType: string;
  targetId: number;
  isBundle: boolean;
  isLimited: boolean;
  isGroup: boolean;
  creatorTargetId: number | undefined;
  quantity: number | undefined;
  limit: number | undefined;
  isResellable: boolean;
  priceOffset: number | undefined;
  optionalPriceFloor: number | undefined;
  isFree: boolean;
  saleLocation: SaleLocationEnum;
  selectedPlaces: string[];
  name: string;
  description: string;
  scheduledStartDate: Date | null;
  scheduledEndDate: Date | null;
  optOutFromRegionalPricing: boolean;
  wearTime?: DurationOptionsEnum;
  priceFloor: number;
  itemDetails?: RobloxItemConfigurationApiGetItemResponse;
  agreementId?: string;
  /** Display name of the selected license agreement's brand/IP, for the confirm-publish
   * dialog (UCP-1793/UCP-1794) — shown alongside the other choices the creator is locking in. */
  licenseAgreementName?: string;
  /** The selected agreement has already registered its maximum number of collectibles
   * (UCP-1961) — blocks publishing a new one under it. */
  licenseAgreementQuotaExceeded?: boolean;
  /** The selected agreement can no longer carry a sale at all (status/window). Combined with
   * isOnSale below to block publishing on-sale under it - publishing not-for-sale stays allowed
   * regardless, the same "delisting" carve-out the update-time licensing validator applies. */
  isLicensedSaleBlocked?: boolean;
  /** The selected agreement's sale window, if any. Whenever it has an end time, the backend
   * requires an off-sale bound before allowing an on-sale publish under it. */
  agreementWindow?: AgreementWindow;
  /** Whether the IP holder content approval flow is enabled for this item. */
  isLicenseApprovalEnabled?: boolean;
  /** Current IP holder content approval view state from UnifiedFeeSystemContainer. */
  approvalViewState?: ApprovalViewState;
  /** True when a known Pending or non-reset Approved record exists, even if listing hydration failed. */
  hasKnownActiveApproval?: boolean;
  /** True while item metadata is locked to an approval snapshot (pending, approved, or stale). */
  isApprovalLocked?: boolean;
  /** Invoked when publishing returns one of CollectibleErrors 152-156 so approval state can refresh. */
  onApprovalPublishError?: (errorCode: number) => void;
}

function PublishPanel(props: PublishPanelProps) {
  const {
    isOnSale,
    itemType,
    targetId,
    isBundle,
    isLimited,
    isGroup,
    creatorTargetId,
    quantity,
    limit,
    isResellable,
    priceOffset,
    optionalPriceFloor,
    isFree,
    saleLocation,
    selectedPlaces,
    name,
    description,
    scheduledStartDate,
    scheduledEndDate,
    optOutFromRegionalPricing,
    wearTime,
    priceFloor,
    itemDetails,
    agreementId,
    licenseAgreementName,
    licenseAgreementQuotaExceeded = false,
    isLicensedSaleBlocked = false,
    agreementWindow,
    isLicenseApprovalEnabled = false,
    approvalViewState = 'disabled',
    hasKnownActiveApproval = false,
    isApprovalLocked = false,
    onApprovalPublishError,
  } = props;
  const shouldHidePublishingFees =
    isLicenseApprovalEnabled &&
    approvalViewState !== 'approved' &&
    (Boolean(agreementId) ||
      hasKnownActiveApproval ||
      approvalViewState === 'pending' ||
      approvalViewState === 'stale');
  const publishingFeesEnabled = !shouldHidePublishingFees && (!isLimited || Boolean(quantity));
  const { data: publishingFeesData, isPlaceholderData: isPublishingFeesPlaceholderData } =
    useGetCollectiblePublishingFees({
      isBundle,
      targetId,
      quantity: isLimited ? Math.trunc(quantity ?? 0) : 0,
      publishingType: isLimited ? 1 : 2,
      saleLocation,
      isResellable,
      isFree,
      enabled: publishingFeesEnabled,
    });
  // Ignore placeholder (keepPreviousData) fees while the query is disabled so a cleared quantity
  // shows `-` rather than the previously fetched amount.
  const publishingFees = publishingFeesEnabled
    ? publishingFeesData?.publishingFeeInRobux
    : undefined;
  // Require a non-placeholder fee quote (including a confirmed 0) before Pay and Publish can
  // submit for an approved item, so a slow quote after Pending -> Approved cannot send 0 or a
  // prior config's fee.
  const confirmedPublishingFees =
    publishingFeesEnabled && !isPublishingFeesPlaceholderData
      ? publishingFeesData?.publishingFeeInRobux
      : undefined;
  const requiresConfirmedPublishingFee =
    isLicenseApprovalEnabled && approvalViewState === 'approved';
  const [showPrepublishDialog, setShowPrepublishDialog] = useState(false);
  const [publishErrorMessage, setPublishErrorMessage] = useState('');
  const [publishErrorCode, setPublishErrorCode] = useState<number | undefined>();
  const [publishErrorTimestamp, setPublishErrorTimestamp] = useState<Date | null>(null);
  const [showPublishErrorDialog, setShowPublishErrorDialog] = useState(false);
  const [showPublishFeeInfoDialog, setShowPublishFeeInfoDialog] = useState(false);
  const [showPublishAdvanceInfoDialog, setShowPublishAdvanceInfoDialog] = useState(false);
  const handleOpenPublishFeeInfoDialog = useCallback(() => {
    if (isFree) {
      setShowPublishFeeInfoDialog(true);
    } else {
      setShowPublishAdvanceInfoDialog(true);
    }
  }, [isFree]);
  const [isPublishAllowedForItemType, setIsPublishAllowedForItemType] = useState(true);
  const [isMetadataAllowed, setIsMetadataAllowed] = useState(true);
  const { user } = useAuthentication();
  const { translate, translateHTML } = useTranslation();
  const showSnackbarMessage = useSnackbarAlert();

  /* oxlint-disable typescript/no-unsafe-type-assertion, typescript/no-unsafe-enum-assignment -- itemType is the mapped Asset/BundleType display string used throughout UFS */
  const isDurableType = getIsDurableType(
    itemType as Asset,
    itemType as RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum,
  );
  /* oxlint-enable typescript/no-unsafe-type-assertion, typescript/no-unsafe-enum-assignment */

  const isScheduled = useMemo(() => {
    return scheduledStartDate !== null || scheduledEndDate !== null;
  }, [scheduledEndDate, scheduledStartDate]);

  const itemPrice = Math.max(
    optionalPriceFloor ?? 1,
    priceOffset ? priceFloor + priceOffset : priceFloor,
  );

  // Whenever the agreement has an end time, the backend requires an off-sale bound before an
  // on-sale publish under it - mirrors AvatarItemLicensingValidator's
  // OffSaleTimeRequiredForAgreement check.
  const isMissingRequiredOffSaleTime =
    isOnSale && agreementWindow?.endTime != null && scheduledEndDate == null;

  const isBlockedByApproval =
    isLicenseApprovalEnabled &&
    (approvalViewState === 'loading' ||
      approvalViewState === 'pending' ||
      approvalViewState === 'stale' ||
      ((Boolean(agreementId) || hasKnownActiveApproval) && approvalViewState !== 'approved'));

  const isPublishAllowed =
    !(isLimited && !quantity) &&
    !!description &&
    isPublishAllowedForItemType &&
    isMetadataAllowed &&
    !licenseAgreementQuotaExceeded &&
    !(isLicensedSaleBlocked && isOnSale) &&
    !isMissingRequiredOffSaleTime &&
    !isBlockedByApproval;
  const isPublishConfirmAllowed =
    isPublishAllowed && (!requiresConfirmedPublishingFee || confirmedPublishingFees !== undefined);

  const itemAssetType = itemDetails?.item?.marketplaceItemDetails?.assetDetails?.assetType;
  const itemBundleType = itemDetails?.item?.marketplaceItemDetails?.bundleDetails?.bundleType;
  const itemGroupId = itemDetails?.item?.creator?.group?.groupId;
  const itemIsEmissive = itemDetails?.item?.isEmissive ?? false;

  useEffect(() => {
    if (itemAssetType === undefined && itemBundleType === undefined) {
      return;
    }
    async function fetchActionAllowed() {
      try {
        const response = await itemconfigurationClient.isActionAllowedForItemType(
          V1PermissionsActionAllowedForItemTypeGetActionEnum.NUMBER_6, // PublishToMarketplace
          itemGroupId,
          itemAssetType,
          itemBundleType,
          undefined,
        );
        if (!response.isActionAllowed) {
          setIsPublishAllowedForItemType(false);
          return;
        }
        setIsPublishAllowedForItemType(true);
        if (response.metadataPermissions) {
          // oxlint-disable-next-line typescript-eslint/no-unnecessary-boolean-literal-compare -- distinguishes absent key (unrestricted) from explicit false (blocked)
          if (itemIsEmissive && response.metadataPermissions.EmissiveResult === false) {
            setIsMetadataAllowed(false);
            return;
          }
        }
        setIsMetadataAllowed(true);
      } catch {
        setIsPublishAllowedForItemType(true);
        setIsMetadataAllowed(true);
      }
    }
    void fetchActionAllowed();
  }, [itemAssetType, itemBundleType, itemGroupId, itemIsEmissive]);

  const showSuccessToast = useCallback(() => {
    showSnackbarMessage(
      'success',
      translate('Message.assetUpdateSuccess', {
        assetType: itemType,
      }),
    );
  }, [showSnackbarMessage, translate, itemType]);

  const navigateToConfigurePage = useCallback(() => {
    const itemTypePath = isBundle ? ItemType.Bundle : ItemType.CatalogAsset;
    window.location.href = getConfigurePageUrl(itemTypePath, targetId);
  }, [isBundle, targetId]);

  const handleSaveChanges = async () => {
    if (isApprovalLocked) {
      return;
    }
    try {
      await itemconfigurationClient.updateCollectibleItemDisplayInfo(
        isBundle,
        targetId,
        name,
        description,
      );
      showSuccessToast();
    } catch {
      setPublishErrorMessage('Message.ErrorSavingChanges');
      setShowPublishErrorDialog(true);
    }
  };

  const publishCollectibleItem = useCallback(async () => {
    setShowPrepublishDialog(false);
    if (!isPublishConfirmAllowed) {
      return;
    }
    if (saleLocation === SaleLocationEnum.Invalid) {
      setPublishErrorMessage('Message.MissingSaleLocations');
      setShowPublishErrorDialog(true);
      return;
    }

    const basePayload = buildPublishCollectiblePayload({
      targetId,
      isBundle,
      isLimited,
      isGroup,
      creatorTargetId,
      publisherUserId: user?.id,
      quantity,
      limit,
      isResellable,
      priceOffset,
      optionalPriceFloor,
      isFree,
      saleLocation,
      selectedPlaces,
      name,
      description,
      optOutFromRegionalPricing,
      agreementId,
    });

    try {
      // TODO @mryumae: durables - add wearTime to the request
      // TODO @mryumae: if publishing variant, call new endpoint
      await itemconfigurationClient.publishCollectible({
        ...basePayload,
        idempotencyToken: uuidService.generateRandomUuid(),
        agreedPublishingFee:
          (requiresConfirmedPublishingFee ? confirmedPublishingFees : publishingFees) ?? 0,
        onSaleTime: scheduledStartDate ?? undefined,
        offSaleTime: scheduledEndDate ?? undefined,
      });
      showSuccessToast();
      navigateToConfigurePage();
    } catch (e) {
      const error = await tryParseResponseError(e);

      if (
        isLicenseApprovalEnabled &&
        error?.code !== undefined &&
        APPROVAL_PUBLISH_ERROR_CODES.has(error.code)
      ) {
        onApprovalPublishError?.(error.code);
      }

      setPublishErrorCode(error?.code);
      setPublishErrorTimestamp(new Date());
      // Values from Roblox.ItemConfiguration.Api.Enums.CollectibleErrors
      switch (error?.code) {
        case undefined:
          setPublishErrorMessage('Message.UnknownError');
          break;
        case 9:
          setPublishErrorMessage('Message.LimitedPublishLimit');
          break;
        case 12:
          setPublishErrorMessage('Message.MissingGroupPermission');
          break;
        case 14:
          setPublishErrorMessage('Message.ItemPendingReview');
          break;
        case 15:
          setPublishErrorMessage('Message.ItemIsModeratedOrPendingReview');
          break;
        case 18:
          setPublishErrorMessage('Message.UserDoesNotOwnItem');
          break;
        case 19:
          setPublishErrorMessage('Message.ItemPriceTooLow');
          break;
        case 20:
          setPublishErrorMessage('Message.ItemPriceTooHigh');
          break;
        case 21:
          setPublishErrorMessage('Message.AssetIdInvalid');
          break;
        case 26:
          setPublishErrorMessage('Message.NameOrDescriptionModerated');
          break;
        case 28:
          setPublishErrorMessage('Message.L2PreviouslyOnSale');
          break;
        case 35:
          setPublishErrorMessage('Message.QuantityInvalid');
          break;
        case 44:
          setPublishErrorMessage('Message.InvalidQuantityLimit');
          break;
        case 45:
          setPublishErrorMessage('Message.AssetCopyOfPublished');
          break;
        case 52:
          setPublishErrorMessage('Message.ItemIsModeratedOrPendingReview');
          break;
        case 59:
          setPublishErrorMessage('Message.PriceOffsetInvalid');
          break;
        case 60:
          setPublishErrorMessage('Message.MinimumPriceInvalid');
          break;
        case 61:
          setPublishErrorMessage('Message.InvalidSaleStatus');
          break;
        case 70:
          setPublishErrorMessage('Message.NotEnoughRobux');
          break;
        case 72:
          setPublishErrorMessage('Message.ItemIsModeratedOrPendingReview');
          break;
        case 75:
          setPublishErrorMessage('Message.ItemHasArchivedDependencies');
          break;
        case 76:
          setPublishErrorMessage('Message.ItemIsDelisted');
          break;
        case 79:
          setPublishErrorMessage('Message.InvalidSaleLocation');
          break;
        case 101:
          // Value 101 is shared across multiple error enums used in Roblox.ItemConfiguration.Api
          setPublishErrorMessage('Message.CalendarQuotaLimit');
          break;
        case 106:
          setPublishErrorMessage('Message.MissingIdVerification');
          break;
        case 125:
          setPublishErrorMessage('Message.MissingTwoStepVerification');
          break;
        case 107:
          setPublishErrorMessage('Message.CreationAccessBlocked');
          break;
        case 108:
          setPublishErrorMessage('Message.MissingPremiumSubscription');
          break;
        case 109:
          setPublishErrorMessage('Message.GroupOwnerMissingPremiumSubscription');
          break;
        case 118:
          setPublishErrorMessage('Message.GrantedItemCannotBePublished');
          break;
        case 122:
          setPublishErrorMessage('Message.NameIsInvalid');
          break;
        case 123:
          setPublishErrorMessage('Message.DescriptionIsInvalid');
          break;
        default:
          setPublishErrorMessage('Message.UnknownError');
      }
      setShowPublishErrorDialog(true);
    }
  }, [
    saleLocation,
    selectedPlaces,
    isGroup,
    creatorTargetId,
    user?.id,
    isFree,
    isBundle,
    optionalPriceFloor,
    targetId,
    isLimited,
    publishingFees,
    confirmedPublishingFees,
    requiresConfirmedPublishingFee,
    quantity,
    limit,
    isResellable,
    priceOffset,
    name,
    description,
    scheduledStartDate,
    scheduledEndDate,
    optOutFromRegionalPricing,
    agreementId,
    isPublishConfirmAllowed,
    isLicenseApprovalEnabled,
    onApprovalPublishError,
    showSuccessToast,
    navigateToConfigurePage,
  ]);

  return (
    <div>
      {isOnSale || isScheduled ? (
        <div className='grid items-center gap-y-[16px] margin-top-[32px] large:[grid-template-columns:3fr_1fr]'>
          <div className='flex [flex-wrap:wrap] items-center gap-x-[16px] padding-right-[12px]'>
            {!shouldHidePublishingFees && (
              <div className='flex items-center'>
                <span className='text-heading-medium margin-right-[12px]'>
                  {translate(
                    isFree ? 'Label.PublishFeeInfoDialogTitle' : 'Label.PublishingAdvance',
                  )}
                </span>
                <Icon name='icon-filled-robux' />
                <span className='text-heading-medium margin-left-[8px]'>
                  {formatPublishingFees(publishingFees)}
                </span>
                <IconButton
                  as='button'
                  icon='icon-regular-circle-i'
                  size='Small'
                  variant='Utility'
                  className='margin-left-[8px]'
                  ariaLabel={translate(
                    isFree ? 'Label.PublishFeeInfoDialogTitle' : 'Label.PublishingAdvance',
                  )}
                  onClick={handleOpenPublishFeeInfoDialog}
                />
              </div>
            )}
            <div className='text-body-medium content-muted margin-top-[8px]'>
              {translateHTML(
                'Message.PolicyDisclaimer',
                [marketplacePolicyLink, communityStandardsLink],
                {
                  lineBreak: <br />,
                },
              )}
            </div>
          </div>
          <div>
            <Button
              variant='Emphasis'
              onClick={() => setShowPrepublishDialog(true)}
              isDisabled={!isPublishAllowed}>
              {translate('Action.PublishItem')}
            </Button>
          </div>
        </div>
      ) : (
        <Button
          variant='Emphasis'
          isDisabled={isApprovalLocked}
          onClick={() => {
            void handleSaveChanges();
          }}>
          {translate('Action.SaveChanges')}
        </Button>
      )}
      <Dialog
        open={showPrepublishDialog}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowPrepublishDialog(false);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent className='min-width-[580px]'>
          <DialogBody>
            <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
              {translate('Label.ConfirmPublish')}
            </DialogTitle>
            <span className='text-body-medium'>
              {translate('Label.PrepublishDialogDescription')}
            </span>
            <div className='margin-top-[24px]'>
              {licenseAgreementName &&
                renderDetailRow(
                  translate('Label.LicenseAgreements'),
                  <span className='text-truncate-end' title={licenseAgreementName}>
                    {licenseAgreementName}
                  </span>,
                )}
              {renderDetailRow(
                translate('Label.ItemType'),
                translate(isLimited ? 'Label.Limited' : 'Label.NonLimited'),
              )}
              {isDurableType &&
                renderDetailRow(translate('Label.Duration'), translate(`Action.${wearTime}`))}
              {isLimited && renderDetailRow(translate('Label.Quantity'), quantity)}
              {isLimited &&
                limit !== undefined &&
                renderDetailRow(
                  translate('Label.LimitCopiesPerUser'),
                  `${limit} (${translate('Label.CanOnlyBeIncreased')})`,
                )}
              {renderDetailRow(
                translate('Label.FreeItem'),
                translate(isFree ? 'Action.Yes' : 'Action.No'),
              )}
              {isResellable &&
                renderDetailRow(translate('Label.Resellable'), translate('Action.Yes'))}
              {saleLocation === SaleLocationEnum.MarketplaceAndAllExperiences &&
                renderDetailRow(
                  translate('Label.SaleLocation'),
                  translate('Label.MarketplaceAndAllExperiences'),
                )}
              {isScheduled &&
                renderDetailRow(
                  translate('Label.ScheduledSale'),
                  <>
                    {scheduledStartDate && (
                      <span>
                        {translate('Message.ScheduledStartDate', {
                          date: scheduledStartDate.toLocaleString(),
                        })}
                      </span>
                    )}
                    {scheduledEndDate && (
                      <span>
                        {translate('Message.ScheduledEndDate', {
                          date: scheduledEndDate.toLocaleString(),
                        })}
                      </span>
                    )}
                  </>,
                )}
            </div>
            {itemPrice * PUBLISHING_ADVANCE_THRESHOLD > (publishingFees ?? 0) && (
              <div className='text-body-medium margin-top-[20px]'>
                {translateHTML('Message.PublishingAdvanceDisclaimer', [publishingAdvanceLink])}
              </div>
            )}
          </DialogBody>
          <DialogFooter>
            <div className='flex justify-end gap-small'>
              <Button
                variant='Standard'
                type='button'
                onClick={() => setShowPrepublishDialog(false)}>
                {translate('Action.Cancel')}
              </Button>
              <Button
                variant='Emphasis'
                type='button'
                isDisabled={!isPublishConfirmAllowed}
                onClick={() => {
                  void publishCollectibleItem();
                }}>
                {translate('Action.PayAndPublish')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={showPublishErrorDialog}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowPublishErrorDialog(false);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody>
            <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
              {translate(
                isOnSale ? 'Message.PublishingUnsuccessful' : 'Message.SavingUnsuccessful',
              )}
            </DialogTitle>
            <span className='text-body-medium'>
              {`${translate('Message.PublishErrorMsgPrefix')} ${translate(publishErrorMessage)}`}
            </span>
          </DialogBody>
          <DialogFooter>
            <div className='flex items-center justify-between gap-medium'>
              <div className='flex flex-col'>
                {publishErrorCode !== undefined && (
                  <>
                    <span className='text-body-small content-muted'>
                      {translate('Label.ErrorCode', { errorCode: publishErrorCode.toString() })}
                    </span>
                    <span className='text-body-small content-muted'>
                      {publishErrorTimestamp?.toISOString()}
                    </span>
                  </>
                )}
              </div>
              <Button
                variant='Emphasis'
                type='button'
                aria-label={translate('Action.Ok')}
                onClick={() => setShowPublishErrorDialog(false)}>
                {translate('Action.Ok')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={showPublishFeeInfoDialog}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowPublishFeeInfoDialog(false);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody>
            <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
              {translate('Label.PublishFeeInfoDialogTitle')}
            </DialogTitle>
            <span className='text-body-medium'>
              {translate('Label.PublishFeeInfoDialogDescription')}
            </span>
          </DialogBody>
          <DialogFooter>
            <div className='flex justify-end gap-small'>
              <Button
                variant='Standard'
                type='button'
                onClick={() => {
                  window.open(
                    `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/en-us/art/marketplace/marketplace-fees-and-commissions#per-unit-fee`,
                    '_blank',
                  );
                  setShowPublishFeeInfoDialog(false);
                }}>
                {translate('Action.LearnMore')}
              </Button>
              <Button
                variant='Emphasis'
                type='button'
                onClick={() => setShowPublishFeeInfoDialog(false)}>
                {translate('Action.Ok')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={showPublishAdvanceInfoDialog}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setShowPublishAdvanceInfoDialog(false);
          }
        }}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent className='min-width-[580px]'>
          <DialogBody>
            <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
              {translate('Label.PublishAdvanceInfoDialogTitle')}
            </DialogTitle>
            <span className='text-body-medium'>
              {translate('Label.PublishAdvanceInfoDialogInfo')}
            </span>
            <br />
            <br />
            <span className='text-body-medium'>
              {translate('Label.PublishAdvanceInfoDialogExample')}
            </span>
            <img
              src={`${process.env.assetPathPrefix}/unifiedFeeSystem/PublishAdvanceInfoTable.png`}
              alt='publish-advance-info-table'
              className='max-width-full margin-top-[16px] [height:auto]'
            />
          </DialogBody>
          <DialogFooter>
            <div className='flex justify-end gap-small'>
              <Button
                variant='Standard'
                type='button'
                onClick={() => {
                  window.open(
                    `${getProductionCreatorHubUrl(process.env.buildTarget)}/docs/en-us/art/marketplace/marketplace-fees-and-commissions#publishing-advance`,
                    '_blank',
                  );
                  setShowPublishAdvanceInfoDialog(false);
                }}>
                {translate('Action.LearnMore')}
              </Button>
              <Button
                variant='Emphasis'
                type='button'
                onClick={() => setShowPublishAdvanceInfoDialog(false)}>
                {translate('Action.Done')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default PublishPanel;
