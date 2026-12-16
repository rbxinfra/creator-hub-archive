import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import type { HydratedListAgreementResponse } from '@rbx/client-content-licensing-api/v1';
import {
  ApprovalContentType,
  ApprovalStatus,
  CreatorType,
  ResellingPermission,
} from '@rbx/client-content-licensing-api/v1';
import type { RobloxApiDevelopModelsUniverseModel } from '@rbx/client-develop/v1';
import type { RobloxItemConfigurationApiGetItemResponse } from '@rbx/client-itemconfiguration/v1';
import {
  RobloxItemConfigurationApiBundleDetailsBundleTypeEnum,
  RobloxItemConfigurationApiAssetDetailsAssetTypeEnum,
  RobloxItemConfigurationApiMarketplaceItemCannotBePublishedReasonEnum,
  RobloxItemConfigurationApiMarketplaceItemSaleStatusEnum,
  RobloxItemConfigurationApiMarketplaceItemCollectibleItemTypeEnum,
  RobloxItemConfigurationApiModelsMarketplaceItemLicensingInfoStateEnum,
} from '@rbx/client-itemconfiguration/v1';
import { StatusCodes } from '@rbx/core';
import { Divider } from '@rbx/foundation-ui';
import { useTranslation } from '@rbx/intl';
import useTranslationWrapper from '@modules/analytics-translations/useTranslationWrapper';
import { translationKey } from '@modules/analytics-translations/wrapperFunctions';
import developClient from '@modules/clients/develop';
import type { ItemConfigurationCollectiblesMetadataResponse } from '@modules/clients/itemconfiguration';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import { useSnackbarAlert } from '@modules/miscellaneous/hooks';
import { TranslationNamespace } from '@modules/miscellaneous/localization';
import ClassicItemVerificationAlert from '../../verification/components/ClassicItemVerificationAlert';
import { parseApprovalCollectibleListing } from '../helper/approvalContentBodyMapper';
import {
  getValidWearTimeTypes,
  mapAssetTypeToString,
  mapBundleTypeToString,
  SaleLocationEnum,
  DurationOptionsEnum,
  DurationOptions,
} from '../helper/UnifiedFeeSystemConstants';
import {
  getAgreementDisplayName,
  getAgreementWindow,
  getEffectiveAgreementWindow,
  getIsDurableType,
  isAgreementQuotaExceeded,
  isAgreementSaleBlocked,
  isImmediateOnSaleAllowed,
} from '../helper/UnifiedFeeSystemHelper';
import { useAgreementById } from '../hooks/useAgreementById';
import { useCancelContentApproval } from '../hooks/useCancelContentApproval';
import { useContentApproval } from '../hooks/useContentApproval';
import { useRestockState } from '../hooks/useRestockState';
import { useSelectableLicenseAgreements } from '../hooks/useSelectableLicenseAgreements';
import type { ApprovalStaleReason, ApprovalViewState } from './ApprovalStatusBanner';
import ApprovalStatusBanner from './ApprovalStatusBanner';
import ItemAttributes from './ItemAttributes';
import ItemAttributesPostPublish from './ItemAttributesPostPublish';
import ItemDetails from './ItemDetails';
import type { LicensePickerProps } from './LicensePicker';
import NonSellableSavePanel from './NonSellableSavePanel';
import Pricing from './Pricing';
import PublishPanel from './PublishPanel';
import type { SelectedPlacesValidationState } from './SaleLocationAndRevenue';
import SaleLocationAndRevenue from './SaleLocationAndRevenue';
import SavePanel from './SavePanel';
import VerificationAlert from './VerificationAlert';

interface UnifiedFeeSystemContainerProps {
  itemDetails?: RobloxItemConfigurationApiGetItemResponse;
  collectiblesMetadata?: ItemConfigurationCollectiblesMetadataResponse;
  isBundle: boolean;
  is2dAsset: boolean;
}

// CollectiblesSaleLocationType values as returned by the itemconfiguration GetItem
// saleLocation.saleLocationType field.
const SALE_LOCATION_TYPE_SHOP_AND_ALL_EXPERIENCES = 1;
const SALE_LOCATION_EXPERIENCES_AND_DEV_API_ONLY = 2;
const SALE_LOCATION_TYPE_SHOP_ONLY = 3;
const SALE_LOCATION_TYPE_SHOP_AND_EXPERIENCES_BY_ID = 4;

// CollectibleErrors.LicenseApprovalMetadataMismatch from Roblox.ItemConfiguration.Api
// CollectibleErrors from Roblox.ItemConfiguration.Api.Enums.CollectibleErrors
const COLLECTIBLE_ERROR_NAME_OR_DESCRIPTION_MODERATED = 26;
const COLLECTIBLE_ERROR_LICENSE_APPROVAL_METADATA_MISMATCH = 156;

// States where licensingInfo.agreementId is populated. A lapsed agreement (Expired/Terminated)
// still needs to hydrate so its resale terms keep applying to the published item.
const LICENSING_STATES_WITH_AGREEMENT: ReadonlySet<RobloxItemConfigurationApiModelsMarketplaceItemLicensingInfoStateEnum> =
  new Set([
    RobloxItemConfigurationApiModelsMarketplaceItemLicensingInfoStateEnum.NUMBER_2, // Licensed
    RobloxItemConfigurationApiModelsMarketplaceItemLicensingInfoStateEnum.NUMBER_3, // Expired
    RobloxItemConfigurationApiModelsMarketplaceItemLicensingInfoStateEnum.NUMBER_4, // Terminated
  ]);

function getUsedWearTimes() {
  // TODO @mryumae: durables - The used options will be retrieved from itemDetails's new RelatedItems field
  return [DurationOptionsEnum.Permanent];
}

function UnifiedFeeSystemContainer(props: UnifiedFeeSystemContainerProps) {
  const { itemDetails, collectiblesMetadata, isBundle, is2dAsset } = props;

  const isGroup = itemDetails?.item?.creator?.group !== undefined;
  const creatorTargetId = isGroup
    ? itemDetails?.item?.creator?.group?.groupId
    : itemDetails?.item?.creator?.user?.userId;
  const targetId = Number(itemDetails?.item?.id);
  const itemType = isBundle
    ? mapBundleTypeToString(
        itemDetails?.item?.marketplaceItemDetails?.bundleDetails?.bundleType ??
          RobloxItemConfigurationApiBundleDetailsBundleTypeEnum.NUMBER_0,
      )
    : mapAssetTypeToString(
        itemDetails?.item?.marketplaceItemDetails?.assetDetails?.assetType ??
          RobloxItemConfigurationApiAssetDetailsAssetTypeEnum.NUMBER_0,
      );

  const isHd = itemDetails?.item?.isHD ?? false;
  const [isCollectible, setIsCollectible] = useState(false);
  const [collectibleItemId, setCollectibleItemId] = useState('');
  const [name, setName] = useState(itemDetails?.item?.name ?? '');
  const [description, setDescription] = useState(itemDetails?.item?.description ?? '');

  const usedWearTimes = useMemo(() => getUsedWearTimes(), []);

  function getDefaultWearTime(): DurationOptionsEnum {
    // Find the first available wear time option that hasn't been used
    return (
      DurationOptions.find((option) => !usedWearTimes.includes(option)) ??
      DurationOptionsEnum.Permanent
    );
  }

  const [isLimited, setIsLimited] = useState(false);
  const [quantity, setQuantity] = useState<number>();
  const [limit, setLimit] = useState<number | undefined>();
  const [initialLimit, setInitialLimit] = useState<number | undefined>();
  const [isFree, setIsFree] = useState(false);
  const [isResellable, setIsResellable] = useState(false);
  const [originalIsResellable, setOriginalIsResellable] = useState(false);
  const [priceOffset, setPriceOffset] = useState<number>();
  const [optionalPriceFloor, setOptionalPriceFloor] = useState<number>();
  const [saleLocation, setSaleLocation] = useState<SaleLocationEnum>(
    SaleLocationEnum.MarketplaceAndAllExperiences,
  );
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
  const [selectedPlacesValidation, setSelectedPlacesValidation] =
    useState<SelectedPlacesValidationState | null>(null);
  const [availablePlaces, setAvailablePlaces] = useState<string[]>([]);
  const [isOnSale, setIsOnSale] = useState(true);
  const [isSaveDisabled, setIsSaveDisabled] = useState(false);
  const [cannotBeSold, setCannotBeSold] = useState(false);
  const [scheduledStartDate, setScheduledStartDate] = useState<Date | null>(null);
  const [scheduledEndDate, setScheduledEndDate] = useState<Date | null>(null);
  // Store the original scheduled sale dates before the user makes changes
  const [preSaveScheduledStartDate, setPreSaveScheduledStartDate] = useState<Date | null>(null);
  const [preSaveScheduledEndDate, setPreSaveScheduledEndDate] = useState<Date | null>(null);
  const [isOptOutRegionalPricing, setIsOptOutRegionalPricing] = useState(false);
  // Selected IP licensing agreement. Also feeds the revenue-split preview and publish request.
  const [selectedAgreement, setSelectedAgreement] = useState<
    HydratedListAgreementResponse | undefined
  >(undefined);

  // An already-licensed item carries its agreement id on collectibleDetails.licensingInfo.
  // Hydrate selectedAgreement from it so the picker pre-selects/locks and the resale gating
  // below applies on edits too, not just at publish time.
  const isAvatarItemLicensingEnabled = collectiblesMetadata?.isAvatarItemLicensingEnabled ?? false;
  const isLicenseApprovalEnabled =
    isAvatarItemLicensingEnabled && (collectiblesMetadata?.isLicenseApprovalEnabled ?? false);
  const licensingInfo = itemDetails?.item?.collectibleDetails?.licensingInfo;
  const hasLinkedAgreementFromReadPath =
    isAvatarItemLicensingEnabled &&
    licensingInfo?.state != null &&
    LICENSING_STATES_WITH_AGREEMENT.has(licensingInfo.state);
  const isItemCollectible = itemDetails?.item?.isCollectible ?? false;
  const creatorType = isGroup ? CreatorType.Group : CreatorType.User;
  const creatorIdString = creatorTargetId != null ? creatorTargetId.toString() : '';
  const {
    agreements: selectableAgreements,
    relevantAgreements,
    targetAccountId,
    isLoading: isAgreementsLoading,
    isError: isAgreementsError,
    initialErrorStatus: initialAgreementsErrorStatus,
    refetch: refetchAgreements,
  } = useSelectableLicenseAgreements({
    creatorType,
    creatorId: creatorIdString,
    enabled: isAvatarItemLicensingEnabled && !isItemCollectible,
  });
  const approvalContentType = isBundle ? ApprovalContentType.Bundle : ApprovalContentType.Asset;
  const approvalContentId = Number.isInteger(targetId) && targetId > 0 ? targetId.toString() : '';
  const {
    approval,
    isLoading: isApprovalLoading,
    isError: isApprovalError,
    errorStatus: approvalErrorStatus,
    refetch: refetchContentApproval,
  } = useContentApproval({
    accountId: targetAccountId,
    contentType: approvalContentType,
    contentId: approvalContentId,
    enabled: isLicenseApprovalEnabled && !isItemCollectible,
  });
  const [staleResetApprovalId, setStaleResetApprovalId] = useState<string | null>(null);
  const [publishInvalidatedForApprovalId, setPublishInvalidatedForApprovalId] = useState<
    string | null
  >(null);
  const hydratedScheduleApprovalIdRef = useRef<string | null>(null);
  const hydratedRejectedApprovalIdRef = useRef<string | null>(null);
  const { agreement: agreementFromReadPathQuery } = useAgreementById({
    creatorType,
    creatorId: creatorIdString,
    agreementId: licensingInfo?.agreementId,
    enabled: hasLinkedAgreementFromReadPath,
  });
  // The query shares its cache key with the picker's own agreement list, so it can still
  // resolve stale cached data even when disabled above — only trust it when the read path is
  // actually active.
  const hydratedAgreementFromReadPath = hasLinkedAgreementFromReadPath
    ? agreementFromReadPathQuery
    : undefined;

  useEffect(() => {
    if (hydratedAgreementFromReadPath) {
      // oxlint-disable-next-line react/set-state-in-effect -- hydrate the editable selection after the linked agreement request resolves
      setSelectedAgreement(hydratedAgreementFromReadPath);
    }
  }, [hydratedAgreementFromReadPath]);

  // Caps the scheduled-sale window to the linked/selected agreement's own start/end time.
  // Mount-once, matching ScheduleReleaseDialog's own `new Date(Date.now())` convention.
  // oxlint-disable-next-line react/purity -- this mount-time snapshot must not advance on rerenders
  const now = useMemo(() => new Date(Date.now()), []);

  const matchedApprovalAgreement = useMemo(() => {
    const approvalAgreementId = approval?.agreementId;
    if (!approvalAgreementId) {
      return undefined;
    }
    return relevantAgreements.find((agreement) => agreement.id === approvalAgreementId);
  }, [approval?.agreementId, relevantAgreements]);

  const { maxCollectiblePrice, limitedMaxQuantity } = collectiblesMetadata ?? {};
  const hydratedApprovalFields = useMemo(() => {
    if (
      approval?.status !== ApprovalStatus.Pending &&
      approval?.status !== ApprovalStatus.Approved &&
      approval?.status !== ApprovalStatus.Rejected
    ) {
      return null;
    }
    // Apply current limits at publish time, without changing Pending or Rejected recovery.
    const isApproved = approval.status === ApprovalStatus.Approved;
    const fields = parseApprovalCollectibleListing(
      approval.collectibleListing,
      isApproved ? maxCollectiblePrice : undefined,
    );
    if (
      isApproved &&
      fields?.isLimited &&
      !fields.isFree &&
      fields.quantity != null &&
      limitedMaxQuantity != null &&
      fields.quantity > limitedMaxQuantity
    ) {
      return null;
    }
    return fields;
  }, [approval, maxCollectiblePrice, limitedMaxQuantity]);

  const currentApprovalId = approval?.id ?? null;
  const rejectedApprovalKey =
    approval?.status === ApprovalStatus.Rejected
      ? (approval.id ?? '__rejected_without_id__')
      : null;
  const isStaleReset = currentApprovalId != null && staleResetApprovalId === currentApprovalId;
  const isPublishInvalidated =
    currentApprovalId != null && publishInvalidatedForApprovalId === currentApprovalId;

  const { approvalViewState, approvalStaleReason } = useMemo((): {
    approvalViewState: ApprovalViewState;
    approvalStaleReason?: ApprovalStaleReason;
  } => {
    if (!isLicenseApprovalEnabled || isItemCollectible) {
      return { approvalViewState: 'disabled' };
    }
    if (isAgreementsLoading || isApprovalLoading) {
      return { approvalViewState: 'loading' };
    }
    if (isAgreementsError || isApprovalError) {
      return { approvalViewState: 'unknown' };
    }
    if (approval == null) {
      return { approvalViewState: 'none' };
    }
    switch (approval.status) {
      case ApprovalStatus.Pending:
        return hydratedApprovalFields == null
          ? { approvalViewState: 'unknown' }
          : { approvalViewState: 'pending' };
      case ApprovalStatus.Approved: {
        if (isStaleReset) {
          return { approvalViewState: 'none' };
        }
        if (
          hydratedApprovalFields == null ||
          !hydratedApprovalFields.name.trim() ||
          !hydratedApprovalFields.description.trim()
        ) {
          return {
            approvalViewState: 'stale',
            approvalStaleReason: 'publishInvalidated',
          };
        }
        const agreementInvalid =
          matchedApprovalAgreement == null ||
          isAgreementSaleBlocked(matchedApprovalAgreement, now) ||
          isAgreementQuotaExceeded(matchedApprovalAgreement.revenueTargetCounts);
        if (isPublishInvalidated || agreementInvalid) {
          return {
            approvalViewState: 'stale',
            approvalStaleReason: isPublishInvalidated ? 'publishInvalidated' : 'agreementInvalid',
          };
        }
        return { approvalViewState: 'approved' };
      }
      case ApprovalStatus.Rejected:
        return { approvalViewState: 'rejected' };
      case ApprovalStatus.Cancelled:
        return { approvalViewState: 'none' };
      case ApprovalStatus.Invalid:
      case undefined:
      default:
        return { approvalViewState: 'unknown' };
    }
  }, [
    isLicenseApprovalEnabled,
    isItemCollectible,
    isAgreementsLoading,
    isApprovalLoading,
    isAgreementsError,
    isApprovalError,
    approval,
    hydratedApprovalFields,
    matchedApprovalAgreement,
    now,
    isPublishInvalidated,
    isStaleReset,
  ]);

  // Keep Publish blocked whenever the backend has returned a known Pending or non-reset Approved
  // record, even if approvalViewState degraded to 'unknown' (e.g. malformed listing or failed
  // refetch) before an agreement was hydrated.
  const hasKnownActiveApproval =
    isLicenseApprovalEnabled &&
    !isItemCollectible &&
    (approval?.status === ApprovalStatus.Pending ||
      (approval?.status === ApprovalStatus.Approved && !isStaleReset));

  // Keep approval-gated fields and Save Changes locked whenever an active approval is shown or a
  // refresh error degrades a known Pending/Approved record to 'unknown', so the cached parsed
  // listing stays visible and draft edits are not lost when Retry recovers.
  const isApprovalLocked =
    approvalViewState === 'pending' ||
    approvalViewState === 'approved' ||
    approvalViewState === 'stale' ||
    (approvalViewState === 'unknown' &&
      hasKnownActiveApproval &&
      (isAgreementsError || isApprovalError));

  // Derive the 12 approval-gated fields directly from the parsed approval snapshot while locked so
  // render always stays in sync without mirroring them through an effect; handleResetStaleApproval
  // seeds the editable draft from these fields when unlocking.
  const activeApprovalFields = isApprovalLocked ? hydratedApprovalFields : null;
  const effectiveName = activeApprovalFields ? activeApprovalFields.name : name;
  const effectiveDescription = activeApprovalFields
    ? activeApprovalFields.description
    : description;
  const effectiveIsLimited = activeApprovalFields ? activeApprovalFields.isLimited : isLimited;
  const effectiveQuantity = activeApprovalFields ? activeApprovalFields.quantity : quantity;
  const effectiveLimit = activeApprovalFields ? activeApprovalFields.limit : limit;
  const effectiveIsFree = activeApprovalFields ? activeApprovalFields.isFree : isFree;
  const effectiveOptionalPriceFloor = activeApprovalFields
    ? activeApprovalFields.optionalPriceFloor
    : optionalPriceFloor;
  const effectivePriceOffset = activeApprovalFields
    ? activeApprovalFields.priceOffset
    : priceOffset;
  const effectiveRawIsResellable = activeApprovalFields
    ? activeApprovalFields.isResellable
    : isResellable;
  const effectiveSaleLocation = activeApprovalFields
    ? activeApprovalFields.saleLocation
    : saleLocation;
  const effectiveSelectedPlaces = activeApprovalFields
    ? activeApprovalFields.selectedPlaces
    : selectedPlaces;
  const effectiveIsOptOutRegionalPricing = activeApprovalFields
    ? activeApprovalFields.isOptOutRegionalPricing
    : isOptOutRegionalPricing;

  const effectiveSelectedAgreement =
    isApprovalLocked && matchedApprovalAgreement != null
      ? matchedApprovalAgreement
      : selectedAgreement;
  const shouldShowLicensePicker =
    isAvatarItemLicensingEnabled &&
    (isItemCollectible
      ? hasLinkedAgreementFromReadPath
      : selectableAgreements.length > 0 || effectiveSelectedAgreement != null);
  // Group editors can publish without access to the owner's agreements. A denied initial
  // list isn't an approval lookup failure; keep showing errors on refresh or approval reads.
  const isGroupAgreementAccessDenied =
    isGroup &&
    initialAgreementsErrorStatus === StatusCodes.FORBIDDEN &&
    effectiveSelectedAgreement == null &&
    approval == null &&
    !isApprovalError;

  // No confirmed resale terms yet — still loading, the lookup failed, or the agreement wasn't
  // found. Used to fail the UI closed below; must never force a save value on its own.
  const isReadPathAgreementUnresolved =
    hasLinkedAgreementFromReadPath && !hydratedAgreementFromReadPath;
  // The agreement's resale terms override the creator's own choice once resolved. Read
  // hydratedAgreementFromReadPath directly (falling back to effectiveSelectedAgreement) instead of
  // only selectedAgreement, which is one render behind via the effect above — using it alone would
  // let a Save click slip through in that gap with a stale, unenforced value. Any value other
  // than the agreement's explicit Allowed counts as restrictive. selectedAgreement can only be
  // set while the picker is rendered (i.e. the flag is on), so ignore it once the flag is off
  // rather than enforce terms from a pick made before it was turned off.
  const relevantAgreement = isAvatarItemLicensingEnabled
    ? (hydratedAgreementFromReadPath ?? effectiveSelectedAgreement)
    : undefined;
  const isResaleKnownDisallowedByAgreement =
    relevantAgreement != null &&
    relevantAgreement.license?.licenseTerms?.reselling !== ResellingPermission.Allowed;
  // Locks the UI while unresolved too, unlike the save value above.
  const resaleDisallowedByAgreement =
    isReadPathAgreementUnresolved || isResaleKnownDisallowedByAgreement;
  // Derived rather than mirrored into isResellable state, so a later effect re-applying the
  // raw value can't clobber it. Only gates new opt-ins — an item that's already resellable
  // keeps that value, since this can't retroactively revoke resale on a published item.
  const effectiveIsResellable =
    isResaleKnownDisallowedByAgreement && !originalIsResellable ? false : effectiveRawIsResellable;

  // Block publishing a new collectible once the agreement has hit its registered-item limit.
  const licenseAgreementQuotaExceeded = isAgreementQuotaExceeded(
    relevantAgreement?.revenueTargetCounts,
  );

  const agreementWindow = useMemo(() => getAgreementWindow(relevantAgreement), [relevantAgreement]);
  // Disables On Sale and Schedule Sale entirely — the agreement can no longer carry a sale.
  // Fails closed while the linked agreement is still resolving too (mirrors
  // resaleDisallowedByAgreement above), so the off-to-on toggle isn't briefly permissive during
  // that gap only to have Save/Publish rejected once the agreement resolves to blocked.
  const isLicensedSaleBlocked =
    isReadPathAgreementUnresolved || isAgreementSaleBlocked(relevantAgreement, now);
  // Gates only the instant on toggle; delisting (on -> off) always stays allowed.
  const canImmediateOnSale = isImmediateOnSaleAllowed(relevantAgreement, now);

  // Re-derives the sale status and schedule from every freshly-picked agreement, per the
  // Unpublished-item state table: blocked statuses can't sell at all; a Perpetual agreement (or
  // no agreement) resets to the same default, unconstrained state as an unlicensed item (on sale,
  // no schedule); a Time Based agreement populates (clamped to now) from its own window. Computed
  // from the `agreement` argument, not the memoized relevantAgreement, since that hasn't updated
  // yet at call time. Blocked-status agreements are checked before the window - an agreement
  // whose window has already lapsed but hasn't yet flipped to Expired (isAgreementSaleBlocked's
  // endTime<=now fallback) must not fall through to the "no window" reset below.
  const handleAgreementSelect = useCallback(
    (agreement: HydratedListAgreementResponse | undefined) => {
      setSelectedAgreement(agreement);
      if (isAgreementSaleBlocked(agreement, now)) {
        setScheduledStartDate(null);
        setScheduledEndDate(null);
        setIsOnSale(false);
        return;
      }
      const window = getAgreementWindow(agreement);
      if (window == null) {
        // No agreement, or a Perpetual one (no end time) - no agreement-driven schedule
        // constraint applies, so reset to the same default, unconstrained state as an
        // unlicensed item. Still gated on isImmediateOnSaleAllowed, though: an Accepted (not yet
        // started) Perpetual agreement must not be forced on sale immediately, same as the
        // time-based branch below.
        setScheduledStartDate(null);
        setScheduledEndDate(null);
        setIsOnSale(isImmediateOnSaleAllowed(agreement, now));
        return;
      }
      const immediate = isImmediateOnSaleAllowed(agreement, now);
      const effective = getEffectiveAgreementWindow(window, now);
      setScheduledStartDate(immediate ? null : (effective?.startTime ?? null));
      setScheduledEndDate(effective?.endTime ?? null);
      setIsOnSale(immediate);
    },
    [now, setIsOnSale, setScheduledEndDate, setScheduledStartDate, setSelectedAgreement],
  );

  // Apply agreement schedule defaults at most once per approval id so Pending -> Approved
  // transitions and transient refetch failures/retries never wipe creator edits to non-gated
  // schedule fields. Also skip when the creator already selected the matching agreement (e.g.
  // immediately after submitting for approval, when the optimistic snapshot with id: null is
  // replaced by the server-assigned approval id) so custom schedules aren't reset to defaults.
  useEffect(() => {
    if (
      !isLicenseApprovalEnabled ||
      isItemCollectible ||
      approval?.id == null ||
      (approvalViewState !== 'pending' && approvalViewState !== 'approved') ||
      matchedApprovalAgreement == null
    ) {
      if (
        approvalViewState === 'disabled' ||
        approvalViewState === 'none' ||
        approvalViewState === 'rejected'
      ) {
        hydratedScheduleApprovalIdRef.current = null;
      }
      return;
    }

    if (hydratedScheduleApprovalIdRef.current === approval.id) {
      return;
    }

    hydratedScheduleApprovalIdRef.current = approval.id;
    if (selectedAgreement?.id === matchedApprovalAgreement.id) {
      return;
    }

    // oxlint-disable-next-line react/set-state-in-effect -- hydrate agreement schedule defaults once per approval id
    handleAgreementSelect(matchedApprovalAgreement);
  }, [
    isLicenseApprovalEnabled,
    isItemCollectible,
    approval?.id,
    approvalViewState,
    matchedApprovalAgreement,
    selectedAgreement?.id,
    handleAgreementSelect,
  ]);

  const intl = useTranslation();
  const { tPendingTranslation } = useTranslationWrapper(intl);
  const showSnackbarMessage = useSnackbarAlert();
  const { mutateAsync: cancelContentApproval, isPending: isCancellingApproval } =
    useCancelContentApproval();

  const resetApprovalFieldsToDefaults = useCallback(() => {
    setName(itemDetails?.item?.name ?? '');
    setDescription(itemDetails?.item?.description ?? '');
    setIsLimited(false);
    setQuantity(undefined);
    setLimit(undefined);
    setIsFree(false);
    setOptionalPriceFloor(undefined);
    setPriceOffset(undefined);
    setIsResellable(false);
    setSaleLocation(SaleLocationEnum.MarketplaceAndAllExperiences);
    setSelectedPlaces([]);
    setIsOptOutRegionalPricing(
      collectiblesMetadata?.isRegionalPricingEnabled
        ? (itemDetails?.item?.dynamicPriceConfiguration?.isOptOutRegionalPricing ?? false)
        : false,
    );
  }, [itemDetails, collectiblesMetadata]);

  const handleResetStaleApproval = useCallback(() => {
    if (approval?.id != null) {
      setStaleResetApprovalId(approval.id);
    }
    if (hydratedApprovalFields != null) {
      setName(hydratedApprovalFields.name);
      setDescription(hydratedApprovalFields.description);
      setIsLimited(hydratedApprovalFields.isLimited);
      setQuantity(hydratedApprovalFields.quantity);
      setLimit(hydratedApprovalFields.limit);
      setIsFree(hydratedApprovalFields.isFree);
      setOptionalPriceFloor(hydratedApprovalFields.optionalPriceFloor);
      setPriceOffset(hydratedApprovalFields.priceOffset);
      setIsResellable(hydratedApprovalFields.isResellable);
      setSaleLocation(hydratedApprovalFields.saleLocation);
      setSelectedPlaces(hydratedApprovalFields.selectedPlaces);
      setIsOptOutRegionalPricing(hydratedApprovalFields.isOptOutRegionalPricing);
    }
    hydratedScheduleApprovalIdRef.current = null;
    handleAgreementSelect(undefined);
  }, [approval, hydratedApprovalFields, handleAgreementSelect]);

  const cancelAccountId = (approval?.targetAccountId?.trim() || targetAccountId).trim();
  // Gate Cancel on the server's Pending status and valid IDs even if approvalViewState degraded to
  // 'unknown' (e.g. a listing snapshot the Configure parser cannot hydrate), so the creator can
  // withdraw the pending request instead of being blocked by 409 conflicts on resubmission.
  const canCancelPendingApproval =
    isLicenseApprovalEnabled &&
    !isItemCollectible &&
    approval?.status === ApprovalStatus.Pending &&
    Boolean(approval?.id?.trim()) &&
    Boolean(approval?.agreementId?.trim()) &&
    cancelAccountId !== '' &&
    approvalContentId !== '';

  const handleCancelApproval = useCallback(async () => {
    const approvalId = approval?.id?.trim();
    const approvalAgreementId = approval?.agreementId?.trim();
    if (!approvalId || !approvalAgreementId || !cancelAccountId || !approvalContentId) {
      return;
    }

    try {
      await cancelContentApproval({
        accountId: cancelAccountId,
        agreementId: approvalAgreementId,
        approvalId,
        contentType: approvalContentType,
        contentId: approvalContentId,
      });

      hydratedScheduleApprovalIdRef.current = null;
      handleAgreementSelect(undefined);
      resetApprovalFieldsToDefaults();

      showSnackbarMessage(
        'success',
        tPendingTranslation(
          'Approval request cancelled.',
          'Toast message shown after cancelling a pending IP holder approval request',
          translationKey('Message.ApprovalCancelledSuccess', TranslationNamespace.ConfigureItem),
        ),
      );
    } catch {
      // useCancelContentApproval invalidates cancelAccountId on settle; also refetch when
      // targetAccountId differs so a stale Pending banner always refreshes to server state.
      if (
        cancelAccountId !== targetAccountId.trim() &&
        targetAccountId.trim() !== '' &&
        approvalContentId !== ''
      ) {
        void refetchContentApproval();
      }
      showSnackbarMessage(
        'error',
        tPendingTranslation(
          "We're having trouble cancelling this approval request. Please try again later.",
          'Toast message shown when cancelling a pending IP holder approval request fails',
          translationKey('Message.ApprovalCancelError', TranslationNamespace.ConfigureItem),
        ),
      );
    }
  }, [
    approval,
    cancelAccountId,
    targetAccountId,
    approvalContentId,
    approvalContentType,
    cancelContentApproval,
    refetchContentApproval,
    handleAgreementSelect,
    resetApprovalFieldsToDefaults,
    showSnackbarMessage,
    tPendingTranslation,
  ]);

  const handleApprovalSubmitConflict = useCallback(() => {
    if (targetAccountId.trim() !== '' && approvalContentId.trim() !== '') {
      void refetchContentApproval({ cancelRefetch: false });
    }
  }, [targetAccountId, approvalContentId, refetchContentApproval]);

  const handleRetryApproval = useCallback(() => {
    if (isAgreementsError) {
      void refetchAgreements();
    }
    if (isApprovalError || !isAgreementsError) {
      void refetchContentApproval();
    }
  }, [isAgreementsError, isApprovalError, refetchAgreements, refetchContentApproval]);

  const handleApprovalPublishError = useCallback(
    (errorCode: number) => {
      if (!isLicenseApprovalEnabled || isItemCollectible) {
        return;
      }
      if (
        (errorCode === COLLECTIBLE_ERROR_LICENSE_APPROVAL_METADATA_MISMATCH ||
          errorCode === COLLECTIBLE_ERROR_NAME_OR_DESCRIPTION_MODERATED) &&
        approval?.id
      ) {
        setPublishInvalidatedForApprovalId(approval.id);
      }
      if (targetAccountId.trim() !== '' && approvalContentId.trim() !== '') {
        void refetchContentApproval();
      }
    },
    [
      isLicenseApprovalEnabled,
      isItemCollectible,
      approval,
      targetAccountId,
      approvalContentId,
      refetchContentApproval,
    ],
  );

  // Single call site both instant-toggle surfaces (ItemDetails' plain Toggle and
  // ScheduleReleaseToggle's Toggle) go through, since both receive setIsOnSale from here.
  // Backend requires an off-sale bound whenever the agreement has one; default to the
  // agreement's own end time on the transition to on-sale when the creator hasn't chosen one via
  // Schedule Sale. Only defaults - never overwrites an already-chosen end date. Uses a functional
  // update rather than reading scheduledEndDate directly: ScheduleReleaseDialog.handleSaveChanges
  // calls setEndDate(displayEndDate) and setIsOnSale(true) back to back in the same batch, so a
  // direct read here would see the pre-batch (stale) scheduledEndDate and could clobber the date
  // the dialog just queued.
  const handleSetIsOnSale = useCallback(
    (nextIsOnSale: boolean) => {
      const requiredEndTime = agreementWindow?.endTime;
      if (nextIsOnSale && requiredEndTime != null) {
        setScheduledEndDate((prevEndDate) => prevEndDate ?? requiredEndTime);
      }
      setIsOnSale(nextIsOnSale);
    },
    [agreementWindow, setIsOnSale, setScheduledEndDate],
  );

  // Defensive clamp for an already-published item whose stored schedule doesn't fit its linked
  // agreement's own window (shouldn't happen in practice, but the agreement can be renegotiated
  // to a narrower window after the item was scheduled). Compares against the agreement's actual
  // bounds (agreementWindow), not the now-floored effectiveAgreementWindow - an already-started
  // sale's past start date is not a violation to correct, and a schedule that's simply fully
  // elapsed (both dates in the past) but still fits within the agreement's own window is left
  // alone rather than resurrected into a new live window; only a date that's actually outside the
  // agreement's bounds gets pulled in to the nearest one. Only clamps an existing out-of-range
  // value - never fills in a null, so Cancel Scheduled Sale's clear-to-null isn't immediately
  // undone by this effect. Skipped entirely once the agreement can no longer carry a sale
  // (isLicensedSaleBlocked): a lapsed/blocked agreement's schedule is left untouched rather than
  // clamped into a window that no longer applies. Updates the pre-save baseline alongside the
  // clamp so this normalization is never mistaken for a user-made change on the next unrelated
  // Save (see SavePanel, which resends whatever scheduledStartDate/scheduledEndDate currently
  // are on every save regardless of scheduledSaleChanged). Never touches isOnSale - that keeps
  // reflecting the real backend sale status set by applyCollectibleDataFromGetItem below.
  useEffect(() => {
    if (!agreementWindow || isLicensedSaleBlocked) {
      return;
    }
    const { startTime, endTime } = agreementWindow;
    const clampedStart =
      startTime != null && scheduledStartDate != null && scheduledStartDate < startTime
        ? startTime
        : scheduledStartDate;
    const clampedEnd =
      endTime != null && scheduledEndDate != null && scheduledEndDate > endTime
        ? endTime
        : scheduledEndDate;

    // Clamping can still invert the range when the agreement's own window is narrower than the
    // stored schedule's duration - clear both rather than guess a replacement, since this is
    // already a defensive case that shouldn't happen. Deliberately leaves the pre-save baseline
    // untouched here (unlike the plain-clamp case below): this schedule is being discarded
    // outright, not renormalized to a still-valid value, so scheduledSaleChanged must flip true
    // and let the next Save actually cancel it on the backend (see SavePanel, which only calls
    // cancelScheduledSaleStatus when scheduledSaleChanged is true) - syncing the baseline here
    // would silently leave the stale, out-of-window schedule live server-side.
    if (clampedStart != null && clampedEnd != null && clampedStart > clampedEnd) {
      // oxlint-disable-next-line react/set-state-in-effect -- defensively discard an invalid persisted schedule
      setScheduledStartDate(null);
      setScheduledEndDate(null);
      return;
    }
    if (clampedStart !== scheduledStartDate) {
      setScheduledStartDate(clampedStart);
      setPreSaveScheduledStartDate(clampedStart);
    }
    if (clampedEnd !== scheduledEndDate) {
      setScheduledEndDate(clampedEnd);
      setPreSaveScheduledEndDate(clampedEnd);
    }
  }, [agreementWindow, isLicensedSaleBlocked, scheduledStartDate, scheduledEndDate]);

  // Restocking state (consolidated in custom hook)
  const [restockState, restockActions] = useRestockState({
    collectibleItemId,
    quantity,
  });
  const {
    originalQuantity,
    hasBeenRestocked,
    restockingFee,
    restockEligible,
    restockIneligibilityReason,
    maxRestockQuantityPerOp,
  } = restockState;
  const { setOriginalQuantity, setHasBeenRestocked } = restockActions;

  const [lastRestockedTime, setLastRestockedTime] = useState<string>();
  const resaleUnlockTime = (() => {
    if (!lastRestockedTime) {
      return undefined;
    }
    const lockDuration = collectiblesMetadata?.restockResaleLockDurationSeconds ?? 7 * 24 * 60 * 60;
    const unlockMs = new Date(lastRestockedTime).getTime() + lockDuration * 1000;
    return new Date(unlockMs).toISOString();
  })();

  const [originalSaleStatus, setOriginalSaleStatus] = useState<boolean>(true);
  const [scheduledSaleChanged, setScheduledSaleChanged] = useState<boolean>(false);
  const [priceFloor, setPriceFloor] = useState<number>(0);
  const [priceFloorDisplayName, setPriceFloorDisplayName] = useState<string>('');

  const [wearTime, setWearTime] = useState<DurationOptionsEnum>(getDefaultWearTime()); // TODO @mryumae: durables - replace with itemDetails?.item?.wearTime once BE is ready

  const isDurableType = getIsDurableType(
    itemDetails?.item?.marketplaceItemDetails?.assetDetails?.assetType,
    itemDetails?.item?.marketplaceItemDetails?.bundleDetails?.bundleType,
  );

  const router = useRouter();
  const isPublishPage = router.pathname.includes('/publish');

  useEffect(() => {
    void getValidWearTimeTypes();
  }, []);

  useEffect(() => {
    const saleChanged =
      preSaveScheduledStartDate !== scheduledStartDate ||
      preSaveScheduledEndDate !== scheduledEndDate;

    // oxlint-disable-next-line react/set-state-in-effect -- track whether the editable schedule differs from its saved snapshot
    setScheduledSaleChanged(saleChanged);
    if (!saleChanged) {
      // Used to reset the on sale toggle if a scheduled sale is canceled before saving the
      // changes. For a fresh (not yet collectible) item that default is "on sale immediately" -
      // but only when the agreement actually allows it. Uses the raw setIsOnSale, not
      // handleSetIsOnSale - this revert-to-baseline path must not auto-refill a required off-sale
      // time the creator just canceled; Publish/Save is disabled instead until they set one
      // (directly, or by reopening Schedule Sale, which prefills from the agreement). Otherwise
      // leave it off rather than force a transition the agreement can't carry.
      if (isCollectible) {
        setIsOnSale(originalSaleStatus);
      } else if (canImmediateOnSale) {
        setIsOnSale(true);
      } else {
        setIsOnSale(false);
      }
    }
  }, [
    preSaveScheduledStartDate,
    preSaveScheduledEndDate,
    scheduledStartDate,
    scheduledEndDate,
    isCollectible,
    originalSaleStatus,
    canImmediateOnSale,
  ]);

  useEffect(() => {
    const getPriceFloor = async () => {
      // TODO @mryumae: durables - Add wear time to getPriceFloor once BE is ready
      const priceFloorResponse = await itemconfigurationClient.getPriceFloor(
        targetId,
        isBundle,
        effectiveIsLimited,
      );
      setPriceFloor(priceFloorResponse?.priceFloorInRobux ?? 0);
      setPriceFloorDisplayName(priceFloorResponse?.displayName ?? '');
    };
    void getPriceFloor();
  }, [targetId, effectiveIsLimited, isBundle]);

  useEffect(() => {
    if (collectiblesMetadata?.isRegionalPricingEnabled) {
      // oxlint-disable-next-line react/set-state-in-effect -- initialize the editable opt-out value from refreshed item details
      setIsOptOutRegionalPricing(
        itemDetails?.item?.dynamicPriceConfiguration?.isOptOutRegionalPricing ?? false,
      );
    }
  }, [
    targetId,
    isBundle,
    collectiblesMetadata?.isRegionalPricingEnabled,
    itemDetails?.item?.dynamicPriceConfiguration?.isOptOutRegionalPricing,
  ]);

  // Populate the editable form with previously submitted values once per rejected approval so the
  // creator can review, tweak, and resubmit without re-entering everything. Placed after the
  // regional-pricing initialization effect so cached rejections aren't clobbered on initial mount.
  useEffect(() => {
    if (
      !isLicenseApprovalEnabled ||
      isItemCollectible ||
      approvalViewState !== 'rejected' ||
      rejectedApprovalKey == null
    ) {
      if (approvalViewState === 'disabled' || approvalViewState === 'none') {
        hydratedRejectedApprovalIdRef.current = null;
      }
      return;
    }

    if (hydratedRejectedApprovalIdRef.current === rejectedApprovalKey) {
      return;
    }

    hydratedRejectedApprovalIdRef.current = rejectedApprovalKey;

    if (hydratedApprovalFields != null) {
      // oxlint-disable-next-line react/set-state-in-effect -- hydrate editable form fields once per rejected approval from its submitted snapshot
      setName(hydratedApprovalFields.name);
      setDescription(hydratedApprovalFields.description);
      setIsLimited(hydratedApprovalFields.isLimited);
      setQuantity(hydratedApprovalFields.quantity);
      setLimit(hydratedApprovalFields.limit);
      setIsFree(hydratedApprovalFields.isFree);
      setOptionalPriceFloor(hydratedApprovalFields.optionalPriceFloor);
      setPriceOffset(hydratedApprovalFields.priceOffset);
      setIsResellable(hydratedApprovalFields.isResellable);
      setSaleLocation(hydratedApprovalFields.saleLocation);
      setSelectedPlaces(hydratedApprovalFields.selectedPlaces);
      setIsOptOutRegionalPricing(hydratedApprovalFields.isOptOutRegionalPricing);
    }

    if (matchedApprovalAgreement != null && selectedAgreement?.id !== matchedApprovalAgreement.id) {
      handleAgreementSelect(matchedApprovalAgreement);
    }
  }, [
    isLicenseApprovalEnabled,
    isItemCollectible,
    approvalViewState,
    rejectedApprovalKey,
    hydratedApprovalFields,
    matchedApprovalAgreement,
    selectedAgreement?.id,
    handleAgreementSelect,
  ]);

  // Resolves the selected places (root place ids) from a set of universe ids.
  const resolveSelectedPlaces = useCallback(async (universeIds: number[]) => {
    const rootPlaceIds = await Promise.all(
      universeIds.map(async (uid) => {
        try {
          const universeDetailResponse: RobloxApiDevelopModelsUniverseModel =
            await developClient.getUniverseDetails(uid);
          return universeDetailResponse?.rootPlaceId
            ? `${universeDetailResponse.rootPlaceId}`
            : null;
        } catch {
          // will not include root place in response
          return null;
        }
      }),
    );
    setSelectedPlaces(rootPlaceIds.filter((id): id is string => id !== null));
  }, []);

  // Reads all collectible item details from the itemconfiguration GetItem response.
  useEffect(() => {
    async function applyCollectibleDataFromGetItem() {
      const item = itemDetails?.item;
      const collectibleDetails = item?.collectibleDetails;
      if (!item?.isCollectible || !collectibleDetails?.collectibleItemId) {
        return;
      }
      setCollectibleItemId(collectibleDetails.collectibleItemId);
      setIsCollectible(true);

      const isItemOnSale =
        item.saleStatus === RobloxItemConfigurationApiMarketplaceItemSaleStatusEnum.NUMBER_0;
      setIsOnSale(isItemOnSale);
      setIsLimited(
        item.collectibleItemType ===
          RobloxItemConfigurationApiMarketplaceItemCollectibleItemTypeEnum.NUMBER_1,
      );

      // Total quantity is sourced directly from the GetItem response instead of a separate
      // catalog-api call.
      setQuantity(collectibleDetails.totalQuantity ?? undefined);
      setOriginalQuantity(collectibleDetails.totalQuantity ?? undefined);

      setHasBeenRestocked((collectibleDetails.totalRestockedQuantity ?? 0) > 0);
      setLastRestockedTime(collectibleDetails.lastRestockedTime?.toISOString() ?? undefined);
      // Eligibility fetch is handled by useRestockState hook via collectibleItemId dependency.

      setLimit(collectibleDetails.quantityLimitPerUser ?? undefined);
      setInitialLimit(collectibleDetails.quantityLimitPerUser ?? undefined);
      // A collectible is free when it has no dynamic price configuration.
      const isItemFree = (item.isCollectible ?? false) && item.dynamicPriceConfiguration == null;
      if (isItemFree) {
        setIsFree(true);
      } else {
        setPriceOffset(item.dynamicPriceConfiguration?.priceOffset);
        const minPrice = item.dynamicPriceConfiguration?.minimumPrice;
        if (minPrice !== 1) {
          setOptionalPriceFloor(minPrice);
        }
      }
      setIsResellable(collectibleDetails.isResellable ?? false);
      setOriginalIsResellable(collectibleDetails.isResellable ?? false);

      const saleLocationType = item.saleLocation?.saleLocationType;
      if (saleLocationType === SALE_LOCATION_TYPE_SHOP_AND_ALL_EXPERIENCES) {
        setSaleLocation(SaleLocationEnum.MarketplaceAndAllExperiences);
      } else if (saleLocationType === SALE_LOCATION_TYPE_SHOP_ONLY) {
        setSaleLocation(SaleLocationEnum.MarketplaceOnly);
      } else if (
        saleLocationType === SALE_LOCATION_EXPERIENCES_AND_DEV_API_ONLY ||
        saleLocationType === SALE_LOCATION_TYPE_SHOP_AND_EXPERIENCES_BY_ID
      ) {
        setSaleLocation(
          saleLocationType === SALE_LOCATION_EXPERIENCES_AND_DEV_API_ONLY
            ? SaleLocationEnum.ExperiencesAndDevAPIOnly
            : SaleLocationEnum.MarketplaceAndExperiencesById,
        );
        await resolveSelectedPlaces(item.saleLocation?.universeIds ?? []);
      }

      // Set scheduledStartDate and scheduledEndDate if scheduled publishing is enabled
      if (collectiblesMetadata?.isScheduledPublishingEnabled) {
        setOriginalSaleStatus(isItemOnSale);

        // There is a pre-existing scheduled sale
        if (item.scheduledRelease) {
          const { onSaleTime, offSaleTime } = item.scheduledRelease;
          const startDate = onSaleTime?.seconds ? new Date(onSaleTime.seconds * 1000) : null;
          const endDate = offSaleTime?.seconds ? new Date(offSaleTime.seconds * 1000) : null;
          setScheduledStartDate(startDate);
          setScheduledEndDate(endDate);
          setPreSaveScheduledStartDate(startDate);
          setPreSaveScheduledEndDate(endDate);
        }
      }
    }

    void applyCollectibleDataFromGetItem();
  }, [
    collectiblesMetadata?.isScheduledPublishingEnabled,
    itemDetails?.item,
    setHasBeenRestocked,
    setOriginalQuantity,
    resolveSelectedPlaces,
  ]);

  useEffect(() => {
    if (!effectiveDescription) {
      // oxlint-disable-next-line react/set-state-in-effect -- preserve the existing form-disabled state synchronization
      setIsSaveDisabled(true);
    } else {
      setIsSaveDisabled(false);
    }
  }, [effectiveDescription]);

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- mirror the refreshed publication restriction into editable form state
    setCannotBeSold(
      itemDetails?.item?.cannotBePublishedReason !==
        RobloxItemConfigurationApiMarketplaceItemCannotBePublishedReasonEnum.NUMBER_0,
    );
  }, [itemDetails]);

  // since limited is not available for collectibles, reset opt out regional pricing.
  useEffect(() => {
    if (isLimited) {
      // oxlint-disable-next-line react/set-state-in-effect -- limited items cannot retain the regional-pricing opt-out
      setIsOptOutRegionalPricing(false);
    }
  }, [isLimited]);

  // Fee debouncing is handled by useRestockState hook.

  const enableItemAttributes = useMemo(() => {
    return (
      (!isCollectible && scheduledSaleChanged) ||
      isOnSale ||
      (isCollectible && scheduledStartDate != null)
    );
  }, [isCollectible, isOnSale, scheduledSaleChanged, scheduledStartDate]);

  const itemAttributes: React.ReactElement = useMemo(() => {
    const displayInfoChanged =
      effectiveName !== itemDetails?.item?.name ||
      effectiveDescription !== itemDetails?.item?.description;

    if (cannotBeSold) {
      return (
        <NonSellableSavePanel
          targetId={targetId}
          name={effectiveName}
          description={effectiveDescription}
          isBundle={isBundle}
          displayInfoChanged={displayInfoChanged}
          isSaveDisabled={isApprovalLocked}
        />
      );
    }

    const displayItemAttributes = isDurableType ? isPublishPage : !isCollectible;

    // License picker props for the Item Attributes section; ItemAttributes /
    // ItemAttributesPostPublish construct the component. Gated on the backend licensing flag.
    // `disabled` is keyed off the synchronous `item.isCollectible` flag (not the async
    // `isCollectible` state) so published items never briefly fire the agreements fetch.
    const licensePickerBaseProps: Omit<LicensePickerProps, 'disabled'> | null =
      shouldShowLicensePicker
        ? {
            creatorType: isGroup ? CreatorType.Group : CreatorType.User,
            creatorId: creatorTargetId != null ? creatorTargetId.toString() : '',
            agreements: isItemCollectible ? undefined : selectableAgreements,
            selectedAgreement: effectiveSelectedAgreement,
            onSelect: handleAgreementSelect,
          }
        : null;

    const isLicensePickerDisabled =
      isItemCollectible ||
      isApprovalLocked ||
      approvalViewState === 'loading' ||
      approvalViewState === 'unknown';

    return (
      <div>
        <Divider className='margin-y-[40px]' />

        {(!is2dAsset || licensePickerBaseProps) && (
          <>
            {displayItemAttributes ? (
              <ItemAttributes
                is2dAsset={is2dAsset}
                licensePickerProps={
                  licensePickerBaseProps
                    ? { ...licensePickerBaseProps, disabled: isLicensePickerDisabled }
                    : null
                }
                isBundle={isBundle}
                isLimited={effectiveIsLimited}
                setIsLimited={setIsLimited}
                quantity={effectiveQuantity}
                setQuantity={setQuantity}
                limit={effectiveLimit}
                setLimit={setLimit}
                isFree={effectiveIsFree}
                setIsFree={setIsFree}
                setPriceOffset={setPriceOffset}
                setOptionalPriceFloor={setOptionalPriceFloor}
                isResellable={effectiveRawIsResellable}
                setIsResellable={setIsResellable}
                resaleDisallowedByAgreement={resaleDisallowedByAgreement}
                collectiblesMetadata={collectiblesMetadata}
                wearTime={wearTime}
                setWearTime={setWearTime}
                usedWearTimes={usedWearTimes}
                isDurableType={isDurableType}
                isCollectible={isCollectible}
                isApprovalLocked={isApprovalLocked}
              />
            ) : (
              <ItemAttributesPostPublish
                is2dAsset={is2dAsset}
                licensePickerProps={
                  licensePickerBaseProps ? { ...licensePickerBaseProps, disabled: true } : null
                }
                isLimited={effectiveIsLimited}
                quantity={effectiveQuantity}
                setQuantity={setQuantity}
                originalQuantity={originalQuantity}
                limit={effectiveLimit}
                setLimit={setLimit}
                initialLimit={initialLimit}
                isFree={effectiveIsFree}
                isResellable={effectiveRawIsResellable}
                setIsResellable={setIsResellable}
                resaleDisallowedByAgreement={resaleDisallowedByAgreement}
                originalIsResellable={originalIsResellable}
                collectiblesMetadata={collectiblesMetadata}
                wearTime={wearTime}
                isBundle={isBundle}
                isDurableType={isDurableType}
                itemId={targetId}
                enableItemAttributes={enableItemAttributes}
                isRestockEnabled={restockEligible}
                hasBeenRestocked={hasBeenRestocked}
                restockIneligibilityReason={restockIneligibilityReason}
                maxRestockQuantityPerOp={maxRestockQuantityPerOp}
                resaleUnlockTime={resaleUnlockTime}
                restockingFee={restockingFee}
              />
            )}
            <Divider className='margin-y-[40px]' />
          </>
        )}

        <div
          style={{
            opacity: enableItemAttributes ? '100%' : '24%',
          }}>
          <Pricing
            isBundle={isBundle}
            isFree={effectiveIsFree}
            is2dAsset={is2dAsset}
            isLimited={effectiveIsLimited}
            isOptOutRegionalPricing={effectiveIsOptOutRegionalPricing}
            setIsOptOutRegionalPricing={setIsOptOutRegionalPricing}
            priceOffset={effectivePriceOffset}
            setPriceOffset={setPriceOffset}
            optionalPriceFloor={effectiveOptionalPriceFloor}
            setOptionalPriceFloor={setOptionalPriceFloor}
            itemTypeString={itemType}
            collectiblesMetadata={collectiblesMetadata}
            priceFloor={priceFloor}
            priceFloorDisplayName={priceFloorDisplayName}
            targetId={targetId}
            itemDetails={itemDetails}
            name={effectiveName}
            isApprovalLocked={isApprovalLocked}
          />
          <Divider className='margin-y-[40px]' />
          <SaleLocationAndRevenue
            isBundle={isBundle}
            targetId={targetId.toString()}
            isLimited={effectiveIsLimited}
            saleLocation={effectiveSaleLocation}
            setSaleLocation={setSaleLocation}
            selectedPlaces={effectiveSelectedPlaces}
            setSelectedPlaces={setSelectedPlaces}
            availablePlaces={availablePlaces}
            setAvailablePlaces={setAvailablePlaces}
            priceOffset={effectivePriceOffset ?? 0}
            minimumPrice={effectiveOptionalPriceFloor ?? 1}
            isFree={effectiveIsFree}
            isAvatarItemLicensingEnabled={isAvatarItemLicensingEnabled}
            licenseId={relevantAgreement?.licenseId ?? undefined}
            isApprovalLocked={isApprovalLocked}
            onSelectedPlacesValidationChange={setSelectedPlacesValidation}
          />
        </div>
        <Divider className='margin-y-[40px]' />

        {!isCollectible ? (
          <PublishPanel
            isOnSale={isOnSale}
            itemType={itemType}
            isBundle={isBundle}
            isLimited={effectiveIsLimited}
            isGroup={isGroup || false}
            creatorTargetId={creatorTargetId}
            targetId={targetId}
            quantity={effectiveQuantity}
            limit={effectiveLimit}
            isResellable={effectiveIsResellable}
            priceOffset={effectivePriceOffset}
            optionalPriceFloor={effectiveOptionalPriceFloor}
            isFree={effectiveIsFree}
            saleLocation={effectiveSaleLocation}
            selectedPlaces={effectiveSelectedPlaces}
            name={effectiveName}
            description={effectiveDescription}
            scheduledStartDate={scheduledStartDate}
            scheduledEndDate={scheduledEndDate}
            optOutFromRegionalPricing={effectiveIsOptOutRegionalPricing}
            wearTime={wearTime}
            priceFloor={priceFloor}
            itemDetails={itemDetails}
            agreementId={relevantAgreement?.id ?? undefined}
            licenseAgreementName={getAgreementDisplayName(relevantAgreement)}
            licenseAgreementQuotaExceeded={licenseAgreementQuotaExceeded}
            isLicensedSaleBlocked={isLicensedSaleBlocked}
            agreementWindow={agreementWindow}
            isLicenseApprovalEnabled={isLicenseApprovalEnabled}
            approvalViewState={approvalViewState}
            hasKnownActiveApproval={hasKnownActiveApproval}
            isApprovalLocked={isApprovalLocked}
            approvalAccountId={relevantAgreement?.targetAccountId ?? (targetAccountId || undefined)}
            onApprovalPublishError={handleApprovalPublishError}
            onResetApprovalForEdit={handleResetStaleApproval}
            onApprovalSubmitConflict={handleApprovalSubmitConflict}
            selectedPlacesValidation={selectedPlacesValidation}
          />
        ) : (
          <SavePanel
            updateDisplayInfoOnly={cannotBeSold}
            isBundle={isBundle}
            targetId={targetId}
            name={effectiveName}
            description={effectiveDescription}
            collectibleItemId={collectibleItemId}
            isOnSale={isOnSale}
            limit={effectiveLimit}
            isResellable={effectiveIsResellable}
            originalIsResellable={originalIsResellable}
            optionalPriceFloor={effectiveOptionalPriceFloor}
            priceOffset={effectivePriceOffset}
            isFree={effectiveIsFree}
            saleLocation={effectiveSaleLocation}
            selectedPlaces={effectiveSelectedPlaces}
            isSaveDisabled={isSaveDisabled}
            licenseAgreementUnresolved={isReadPathAgreementUnresolved}
            isLicensedSaleBlocked={isLicensedSaleBlocked}
            agreementWindow={agreementWindow}
            collectiblesMetadata={collectiblesMetadata}
            scheduledStartDate={scheduledStartDate}
            scheduledEndDate={scheduledEndDate}
            scheduledSaleChanged={scheduledSaleChanged}
            setOriginalSaleStatus={setOriginalSaleStatus}
            setOriginalIsResellable={setOriginalIsResellable}
            setPreSaveScheduledStartDate={setPreSaveScheduledStartDate}
            setPreSaveScheduledEndDate={setPreSaveScheduledEndDate}
            optOutFromRegionalPricing={effectiveIsOptOutRegionalPricing}
            displayInfoChanged={displayInfoChanged}
            quantity={effectiveQuantity}
            originalQuantity={originalQuantity}
            restockingFee={restockingFee}
            setQuantity={setQuantity}
            setOriginalQuantity={setOriginalQuantity}
            setLastRestockedTime={setLastRestockedTime}
            maxRestockQuantityPerOp={maxRestockQuantityPerOp}
          />
        )}
      </div>
    );
  }, [
    effectiveName,
    itemDetails,
    effectiveDescription,
    cannotBeSold,
    isDurableType,
    isPublishPage,
    isCollectible,
    is2dAsset,
    isBundle,
    effectiveIsLimited,
    effectiveQuantity,
    effectiveLimit,
    effectiveIsFree,
    effectiveRawIsResellable,
    effectiveIsResellable,
    collectiblesMetadata,
    wearTime,
    usedWearTimes,
    initialLimit,
    originalIsResellable,
    targetId,
    enableItemAttributes,
    effectiveIsOptOutRegionalPricing,
    effectivePriceOffset,
    effectiveOptionalPriceFloor,
    itemType,
    priceFloor,
    priceFloorDisplayName,
    effectiveSaleLocation,
    effectiveSelectedPlaces,
    availablePlaces,
    isOnSale,
    isGroup,
    creatorTargetId,
    scheduledStartDate,
    scheduledEndDate,
    collectibleItemId,
    isSaveDisabled,
    scheduledSaleChanged,
    originalQuantity,
    hasBeenRestocked,
    restockingFee,
    restockEligible,
    setOriginalQuantity,
    restockIneligibilityReason,
    resaleUnlockTime,
    maxRestockQuantityPerOp,
    effectiveSelectedAgreement,
    handleAgreementSelect,
    relevantAgreement,
    isAvatarItemLicensingEnabled,
    isItemCollectible,
    selectableAgreements,
    shouldShowLicensePicker,
    resaleDisallowedByAgreement,
    licenseAgreementQuotaExceeded,
    isReadPathAgreementUnresolved,
    isLicensedSaleBlocked,
    agreementWindow,
    isLicenseApprovalEnabled,
    approvalViewState,
    hasKnownActiveApproval,
    isApprovalLocked,
    targetAccountId,
    handleApprovalPublishError,
    handleResetStaleApproval,
    handleApprovalSubmitConflict,
    selectedPlacesValidation,
  ]);

  return (
    <div className='xxlarge:padding-right-[10%] width-full max-width-[1800px]'>
      {!isCollectible &&
        !cannotBeSold &&
        (is2dAsset ? <ClassicItemVerificationAlert /> : <VerificationAlert />)}
      {isLicenseApprovalEnabled && !isItemCollectible && !isGroupAgreementAccessDenied && (
        <ApprovalStatusBanner
          status={approvalViewState}
          staleReason={approvalStaleReason}
          decisionNote={approval?.decisionNote}
          errorStatus={approvalErrorStatus}
          onReset={handleResetStaleApproval}
          onRetry={handleRetryApproval}
          onCancelApproval={canCancelPendingApproval ? handleCancelApproval : undefined}
          isCancellingApproval={isCancellingApproval}
        />
      )}
      <ItemDetails
        cannotBeSold={cannotBeSold}
        isBundle={isBundle}
        isCollectible={isCollectible}
        isOnSale={isOnSale}
        setIsOnSale={handleSetIsOnSale}
        name={effectiveName}
        setName={setName}
        description={effectiveDescription}
        setDescription={setDescription}
        targetId={targetId}
        itemDetails={itemDetails}
        setStartDate={setScheduledStartDate}
        startDate={scheduledStartDate}
        setEndDate={setScheduledEndDate}
        endDate={scheduledEndDate}
        collectiblesMetadata={collectiblesMetadata}
        scheduledSaleChanged={scheduledSaleChanged}
        setScheduledSaleChanged={setScheduledSaleChanged}
        isHd={isHd}
        agreementWindow={agreementWindow}
        isLicensedSaleBlocked={isLicensedSaleBlocked}
        canImmediateOnSale={canImmediateOnSale}
        isApprovalLocked={isApprovalLocked}
      />
      {itemAttributes}
    </div>
  );
}

export default UnifiedFeeSystemContainer;
