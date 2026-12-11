import type { ReactElement } from 'react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ApprovalContentType } from '@rbx/client-content-licensing-api/v1';
import type {
  RobloxItemConfigurationApiGetItemResponse,
  RobloxItemConfigurationApiModelsResponseBundleBundleInfoBundleTypeEnum,
} from '@rbx/client-itemconfiguration/v1';
import { V1PermissionsActionAllowedForItemTypeGetActionEnum } from '@rbx/client-itemconfiguration/v1';
import { StatusCodes, uuidService } from '@rbx/core';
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
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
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
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import {
  buildApprovalCollectibleListingSubmission,
  buildPublishCollectiblePayload,
  DEFAULT_PAID_MINIMUM_PRICE,
} from '../helper/approvalContentBodyMapper';
import { hasLimitedLimitError, hasLimitedQuantityError } from '../helper/limitedItemValidation';
import type { DurationOptionsEnum } from '../helper/UnifiedFeeSystemConstants';
import {
  PUBLISHING_ADVANCE_THRESHOLD,
  SaleLocationEnum,
} from '../helper/UnifiedFeeSystemConstants';
import type { AgreementWindow } from '../helper/UnifiedFeeSystemHelper';
import { getConfigurePageUrl, getIsDurableType } from '../helper/UnifiedFeeSystemHelper';
import { useGetCollectiblePublishingFees } from '../hooks/useGetCollectiblePublishingFees';
import { getClientErrorStatus } from '../hooks/useSelectableLicenseAgreements';
import {
  isAmbiguousSubmitApprovalError,
  useSubmitContentApproval,
} from '../hooks/useSubmitContentApproval';
import type { ApprovalViewState } from './ApprovalStatusBanner';
import type { SelectedPlacesValidationState } from './SaleLocationAndRevenue';
import { getSelectedPlacesKey } from './SaleLocationAndRevenue';

// CollectibleErrors 152-156 from Roblox.ItemConfiguration.Api.Enums.CollectibleErrors
const APPROVAL_PUBLISH_ERROR_CODES: ReadonlySet<number> = new Set([152, 153, 154, 155, 156]);
// CollectibleErrors.NameOrDescriptionModerated (26) — approved text rejected by publish moderation
const COLLECTIBLE_ERROR_NAME_OR_DESCRIPTION_MODERATED = 26;

interface ApprovalErrorDialogState {
  title: string;
  message: string;
  code: number | undefined;
  timestamp: Date;
}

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
  /** Target Rights account ID for submitting content approvals (from selectedAgreement.targetAccountId). */
  approvalAccountId?: string;
  /** Invoked when publishing returns CollectibleErrors 152-156 or approved-item text moderation (26). */
  onApprovalPublishError?: (errorCode: number) => void;
  /** Invoked to unlock a publish-invalidated approval (e.g. error 26) for editing and resubmission. */
  onResetApprovalForEdit?: () => void;
  /** Invoked when Submit for approval returns 409 Conflict so existing approval state can refresh. */
  onApprovalSubmitConflict?: () => void;
  /** Async validation state from SaleLocationAndRevenue for the current `selectedPlaces`. */
  selectedPlacesValidation?: SelectedPlacesValidationState | null;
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
    approvalAccountId,
    onApprovalPublishError,
    onResetApprovalForEdit,
    onApprovalSubmitConflict,
    selectedPlacesValidation = null,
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
  const [showSubmitApprovalDialog, setShowSubmitApprovalDialog] = useState(false);
  const [publishErrorMessage, setPublishErrorMessage] = useState('');
  const [approvalErrorDialog, setApprovalErrorDialog] = useState<ApprovalErrorDialogState | null>(
    null,
  );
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
  const intl = useTranslation();
  const { translate, translateHTML } = intl;
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const showSnackbarMessage = useSnackbarAlert();
  const { mutateAsync: submitContentApproval, isPending: isSubmitApprovalPending } =
    useSubmitContentApproval();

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

  const isSubmitForApprovalMode =
    isLicenseApprovalEnabled &&
    Boolean(agreementId) &&
    !hasKnownActiveApproval &&
    (approvalViewState === 'none' || approvalViewState === 'rejected');

  const approvalContentId = Number.isInteger(targetId) && targetId > 0 ? targetId.toString() : '';

  const requiresSelectedPlaces =
    saleLocation === SaleLocationEnum.ExperiencesAndDevAPIOnly ||
    saleLocation === SaleLocationEnum.MarketplaceAndExperiencesById;
  const currentSelectedPlacesKey = getSelectedPlacesKey(selectedPlaces);
  const areSelectedPlacesValidated =
    selectedPlacesValidation != null &&
    selectedPlacesValidation.isValid &&
    selectedPlacesValidation.placesKey === currentSelectedPlacesKey;
  const hasValidSelectedPlaces =
    !requiresSelectedPlaces ||
    (selectedPlaces.length > 0 &&
      selectedPlaces.every((place) => {
        const parsed = Number(place);
        return Number.isInteger(parsed) && parsed > 0;
      }) &&
      areSelectedPlacesValidated);

  const isSubmitForApprovalAllowed =
    Boolean(name.trim()) &&
    Boolean(description.trim()) &&
    !hasLimitedQuantityError({ isLimited, isFree, quantity }) &&
    !hasLimitedLimitError({ isLimited, quantity, limit }) &&
    saleLocation !== SaleLocationEnum.Invalid &&
    hasValidSelectedPlaces &&
    isPublishAllowedForItemType &&
    isMetadataAllowed &&
    !licenseAgreementQuotaExceeded &&
    !isLicensedSaleBlocked &&
    approvalViewState !== 'loading' &&
    approvalViewState !== 'unknown' &&
    Boolean(agreementId) &&
    Boolean(approvalAccountId) &&
    approvalContentId !== '' &&
    !isSubmitApprovalPending;

  const isSubmitForApprovalConfirmAllowed =
    isSubmitForApprovalMode && isSubmitForApprovalAllowed && (isOnSale || isScheduled);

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

  const handleSaveChanges = useCallback(async () => {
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
  }, [isApprovalLocked, isBundle, targetId, name, description, showSuccessToast]);

  const handleSaveChangesClick = useCallback(() => {
    void handleSaveChanges();
  }, [handleSaveChanges]);

  const handleSubmitForApproval = useCallback(async () => {
    if (
      !isSubmitForApprovalConfirmAllowed ||
      !agreementId ||
      !approvalAccountId ||
      approvalContentId === ''
    ) {
      return;
    }

    const collectibleListing = buildApprovalCollectibleListingSubmission({
      name,
      description,
      isLimited,
      quantity,
      limit,
      isFree,
      optionalPriceFloor,
      priceOffset,
      isResellable,
      saleLocation,
      selectedPlaces,
      optOutFromRegionalPricing,
    });

    try {
      await submitContentApproval({
        accountId: approvalAccountId,
        agreementId,
        contentType: isBundle ? ApprovalContentType.Bundle : ApprovalContentType.Asset,
        contentId: approvalContentId,
        collectibleListing,
      });
      setShowSubmitApprovalDialog(false);
      showSnackbarMessage(
        'success',
        tPendingTranslation(
          'Submitted for IP holder approval.',
          'Toast message shown after submitting an item for IP holder approval',
          translationKey('Message.ApprovalSubmittedSuccess', TranslationNamespace.ConfigureItem),
        ),
      );
    } catch (e) {
      setShowSubmitApprovalDialog(false);
      const error = await tryParseResponseError(e);
      const errorStatus = error?.status ?? getClientErrorStatus(e);
      if (errorStatus === StatusCodes.CONFLICT || isAmbiguousSubmitApprovalError(e, errorStatus)) {
        onApprovalSubmitConflict?.();
      }
      setApprovalErrorDialog({
        title: tPendingTranslation(
          'Submission unsuccessful',
          'Heading of the error dialog shown when submitting an item for IP holder approval fails',
          translationKey('Message.ApprovalSubmitUnsuccessful', TranslationNamespace.ConfigureItem),
        ),
        message: tPendingTranslation(
          "We couldn't submit this item for IP holder approval. Please try again.",
          'Error dialog message shown when submitting an item for IP holder approval fails',
          translationKey('Message.ApprovalSubmitError', TranslationNamespace.ConfigureItem),
        ),
        code: error?.code,
        timestamp: new Date(),
      });
    }
  }, [
    isSubmitForApprovalConfirmAllowed,
    agreementId,
    approvalAccountId,
    approvalContentId,
    isBundle,
    isLimited,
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
    submitContentApproval,
    onApprovalSubmitConflict,
    showSnackbarMessage,
    tPendingTranslation,
  ]);

  const handleOpenSubmitApprovalDialog = useCallback(() => {
    setShowSubmitApprovalDialog(true);
  }, []);

  const handleCloseSubmitApprovalDialog = useCallback(() => {
    setShowSubmitApprovalDialog(false);
  }, []);

  const handleSubmitApprovalDialogOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen && !isSubmitApprovalPending) {
        setShowSubmitApprovalDialog(false);
      }
    },
    [isSubmitApprovalPending],
  );

  const handleConfirmSubmitForApproval = useCallback(() => {
    void handleSubmitForApproval();
  }, [handleSubmitForApproval]);

  const handleOpenPrepublishDialog = useCallback(() => {
    setShowPrepublishDialog(true);
  }, []);

  const handleApprovalErrorDialogOpenChange = useCallback((nextOpen: boolean) => {
    if (!nextOpen) {
      setApprovalErrorDialog(null);
    }
  }, []);

  const handleCloseApprovalErrorDialog = useCallback(() => {
    setApprovalErrorDialog(null);
  }, []);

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
        (APPROVAL_PUBLISH_ERROR_CODES.has(error.code) ||
          (approvalViewState === 'approved' &&
            error.code === COLLECTIBLE_ERROR_NAME_OR_DESCRIPTION_MODERATED))
      ) {
        onApprovalPublishError?.(error.code);
      }

      const approvalErrorMessage = (() => {
        if (error?.code === undefined) {
          return undefined;
        }
        switch (error.code) {
          case 152:
            return tPendingTranslation(
              "We couldn't verify the IP holder approval for this item. Please try again.",
              'Publish error message when CollectibleErrors.FailedToGetApproval (152) is returned',
              translationKey('Message.FailedToGetApproval', TranslationNamespace.ConfigureItem),
            );
          case 153:
            return tPendingTranslation(
              'IP holder approval is required before publishing this item under the selected license agreement.',
              'Publish error message when CollectibleErrors.LicenseApprovalRequired (153) is returned',
              translationKey('Message.LicenseApprovalRequired', TranslationNamespace.ConfigureItem),
            );
          case 154:
            return tPendingTranslation(
              'This item is still awaiting IP holder approval and cannot be published yet.',
              'Publish error message when CollectibleErrors.LicenseApprovalPending (154) is returned',
              translationKey('Message.LicenseApprovalPending', TranslationNamespace.ConfigureItem),
            );
          case 155:
            return tPendingTranslation(
              'The IP holder rejected this item. Update the item details and submit for approval again.',
              'Publish error message when CollectibleErrors.LicenseApprovalRejected (155) is returned',
              translationKey('Message.LicenseApprovalRejected', TranslationNamespace.ConfigureItem),
            );
          case 156:
            return tPendingTranslation(
              'Item details or the uploaded asset version changed after IP holder approval. Reset the approval and resubmit to publish.',
              'Publish error message when CollectibleErrors.LicenseApprovalMetadataMismatch (156) is returned',
              translationKey(
                'Message.LicenseApprovalMetadataMismatch',
                TranslationNamespace.ConfigureItem,
              ),
            );
          default:
            return undefined;
        }
      })();

      if (approvalErrorMessage !== undefined) {
        setApprovalErrorDialog({
          title: translate('Message.PublishingUnsuccessful'),
          message: approvalErrorMessage,
          code: error?.code,
          timestamp: new Date(),
        });
        return;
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
    approvalViewState,
    onApprovalPublishError,
    showSuccessToast,
    navigateToConfigurePage,
    translate,
    tPendingTranslation,
  ]);

  const submitForApprovalLabel = tPendingTranslation(
    'Submit for approval',
    'Primary button label to send a licensed item to the IP holder for approval',
    translationKey('Action.SubmitForApproval', TranslationNamespace.ConfigureItem),
  );

  const shouldShowOffSaleApprovalHint = !isOnSale && !isScheduled && isSubmitForApprovalMode;

  const getSaleLocationDisplayLabel = () => {
    switch (saleLocation) {
      case SaleLocationEnum.MarketplaceAndAllExperiences:
        return translate('Label.MarketplaceAndAllExperiences');
      case SaleLocationEnum.MarketplaceOnly:
        return translate('Label.SellInMarketplace');
      case SaleLocationEnum.ExperiencesAndDevAPIOnly:
        return translate('Label.SpecificExperiences');
      case SaleLocationEnum.MarketplaceAndExperiencesById:
        return tPendingTranslation(
          '{marketplace} & {experiences}',
          'Combined sale location display label when an item sells in both Marketplace and specific experiences',
          translationKey(
            'Label.MarketplaceAndSpecificExperiences',
            TranslationNamespace.ConfigureItem,
          ),
          {
            marketplace: translate('Label.SellInMarketplace'),
            experiences: translate('Label.SpecificExperiences'),
          },
        );
      case SaleLocationEnum.Invalid:
      default:
        return '';
    }
  };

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
            {isSubmitForApprovalMode ? (
              <Button
                variant='Emphasis'
                onClick={handleOpenSubmitApprovalDialog}
                isLoading={isSubmitApprovalPending}
                isDisabled={!isSubmitForApprovalAllowed}>
                {submitForApprovalLabel}
              </Button>
            ) : (
              <Button
                variant='Emphasis'
                onClick={handleOpenPrepublishDialog}
                isDisabled={!isPublishAllowed}>
                {translate('Action.PublishItem')}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className='flex flex-col items-start gap-small'>
          <Button variant='Emphasis' isDisabled={isApprovalLocked} onClick={handleSaveChangesClick}>
            {translate('Action.SaveChanges')}
          </Button>
          {shouldShowOffSaleApprovalHint && (
            <span className='text-body-medium content-muted'>
              {tPendingTranslation(
                'Turn this item on sale or schedule a sale to submit it for IP holder approval.',
                'Helper hint shown below Save Changes when a license agreement is selected on an off-sale unscheduled item',
                translationKey('Message.OffSaleApprovalHint', TranslationNamespace.ConfigureItem),
              )}
            </span>
          )}
        </div>
      )}
      <Dialog
        open={showSubmitApprovalDialog}
        onOpenChange={handleSubmitApprovalDialogOpenChange}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent className='min-width-[580px]'>
          <DialogBody>
            <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
              {tPendingTranslation(
                'Send to IP holder for approval?',
                'Heading of the confirmation dialog shown before submitting a licensed item for IP holder approval',
                translationKey(
                  'Title.ConfirmSubmitForApproval',
                  TranslationNamespace.ConfigureItem,
                ),
              )}
            </DialogTitle>
            <span className='text-body-medium'>
              {tPendingTranslation(
                'Review the details below before sending this item to the IP holder. Approval-gated fields will be locked while your request is under review.',
                'Description of the confirmation dialog shown before submitting a licensed item for IP holder approval',
                translationKey(
                  'Description.ConfirmSubmitForApproval',
                  TranslationNamespace.ConfigureItem,
                ),
              )}
            </span>
            <div className='margin-top-large'>
              {licenseAgreementName &&
                renderDetailRow(
                  translate('Label.LicenseAgreements'),
                  <span className='text-truncate-end' title={licenseAgreementName}>
                    {licenseAgreementName}
                  </span>,
                )}
              {renderDetailRow(translate('Label.ItemName'), name)}
              {renderDetailRow(translate('Label.ItemDescription'), description)}
              {renderDetailRow(
                translate('Label.ItemType'),
                translate(isLimited ? 'Label.Limited' : 'Label.NonLimited'),
              )}
              {isLimited && renderDetailRow(translate('Label.Quantity'), quantity)}
              {isLimited &&
                limit !== undefined &&
                renderDetailRow(translate('Label.LimitCopiesPerUser'), limit)}
              {renderDetailRow(
                translate('Label.FreeItem'),
                translate(isFree ? 'Action.Yes' : 'Action.No'),
              )}
              {!isFree &&
                renderDetailRow(
                  translate('Label.DoNotPriceBelow'),
                  optionalPriceFloor && optionalPriceFloor > 0
                    ? optionalPriceFloor
                    : DEFAULT_PAID_MINIMUM_PRICE,
                )}
              {!isFree &&
                renderDetailRow(translate('Label.AmountAbovePriceFloor'), priceOffset ?? 0)}
              {renderDetailRow(
                translate('Label.Resellable'),
                translate(isResellable ? 'Action.Yes' : 'Action.No'),
              )}
              {saleLocation !== SaleLocationEnum.Invalid &&
                renderDetailRow(
                  translate('Label.SaleLocation'),
                  <>
                    <span>{getSaleLocationDisplayLabel()}</span>
                    {requiresSelectedPlaces && selectedPlaces.length > 0 && (
                      <span>{selectedPlaces.join(', ')}</span>
                    )}
                  </>,
                )}
              {!isLimited &&
                renderDetailRow(
                  translate('Label.RegionalPricing'),
                  translate(optOutFromRegionalPricing ? 'Label.Disabled' : 'Label.Enabled'),
                )}
            </div>
          </DialogBody>
          <DialogFooter>
            <div className='flex justify-end gap-small'>
              <Button
                variant='Standard'
                type='button'
                isDisabled={isSubmitApprovalPending}
                onClick={handleCloseSubmitApprovalDialog}>
                {translate('Action.Cancel')}
              </Button>
              <Button
                variant='Emphasis'
                type='button'
                isLoading={isSubmitApprovalPending}
                isDisabled={!isSubmitForApprovalConfirmAllowed}
                onClick={handleConfirmSubmitForApproval}>
                {submitForApprovalLabel}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog
        open={approvalErrorDialog !== null}
        onOpenChange={handleApprovalErrorDialogOpenChange}
        size='Medium'
        isModal
        hasCloseAffordance={false}>
        <DialogContent>
          <DialogBody>
            <DialogTitle className='text-heading-medium margin-y-none padding-bottom-small'>
              {approvalErrorDialog?.title}
            </DialogTitle>
            <span className='text-body-medium'>{approvalErrorDialog?.message}</span>
          </DialogBody>
          <DialogFooter>
            <div className='flex items-center justify-between gap-medium'>
              <div className='flex flex-col'>
                {approvalErrorDialog?.code !== undefined && (
                  <>
                    <span className='text-body-small content-muted'>
                      {translate('Label.ErrorCode', {
                        errorCode: approvalErrorDialog.code.toString(),
                      })}
                    </span>
                    <span className='text-body-small content-muted'>
                      {approvalErrorDialog.timestamp.toISOString()}
                    </span>
                  </>
                )}
              </div>
              <Button
                variant='Emphasis'
                type='button'
                aria-label={translate('Action.Ok')}
                onClick={handleCloseApprovalErrorDialog}>
                {translate('Action.Ok')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
              <div className='flex gap-small'>
                {isLicenseApprovalEnabled &&
                  (approvalViewState === 'approved' || approvalViewState === 'stale') &&
                  publishErrorCode === COLLECTIBLE_ERROR_NAME_OR_DESCRIPTION_MODERATED &&
                  onResetApprovalForEdit != null && (
                    <Button
                      variant='Standard'
                      type='button'
                      onClick={() => {
                        setShowPublishErrorDialog(false);
                        onResetApprovalForEdit();
                      }}>
                      {tPendingTranslation(
                        'Reset',
                        'Action button label to unlock a stale approval on the Configure page',
                        translationKey('Action.ResetApproval', TranslationNamespace.ConfigureItem),
                      )}
                    </Button>
                  )}
                <Button
                  variant='Emphasis'
                  type='button'
                  aria-label={translate('Action.Ok')}
                  onClick={() => setShowPublishErrorDialog(false)}>
                  {translate('Action.Ok')}
                </Button>
              </div>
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
