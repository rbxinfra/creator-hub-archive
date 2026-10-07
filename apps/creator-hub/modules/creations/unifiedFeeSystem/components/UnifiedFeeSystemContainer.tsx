import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import type { HydratedListAgreementResponse } from '@rbx/client-content-licensing-api/v1';
import { CreatorType, ResellingPermission } from '@rbx/client-content-licensing-api/v1';
import type { RobloxApiDevelopModelsUniverseModel } from '@rbx/client-develop/v1';
import type {
  RobloxItemConfigurationApiGetItemResponse,
  RobloxItemConfigurationApiRentalOption,
  RobloxItemConfigurationApiModelsMarketplaceItemRegionalRentalPrice,
} from '@rbx/client-itemconfiguration/v1';
import {
  RobloxItemConfigurationApiBundleDetailsBundleTypeEnum,
  RobloxItemConfigurationApiAssetDetailsAssetTypeEnum,
  RobloxItemConfigurationApiMarketplaceItemCannotBePublishedReasonEnum,
  RobloxItemConfigurationApiMarketplaceItemSaleStatusEnum,
  RobloxItemConfigurationApiMarketplaceItemCollectibleItemTypeEnum,
  RobloxItemConfigurationApiModelsMarketplaceItemLicensingInfoStateEnum,
} from '@rbx/client-itemconfiguration/v1';
import { Divider } from '@rbx/foundation-ui';
import developClient from '@modules/clients/develop';
import type { ItemConfigurationCollectiblesMetadataResponse } from '@modules/clients/itemconfiguration';
import itemconfigurationClient from '@modules/clients/itemconfiguration';
import TimedOptionsDialog from '../../itemConfiguration/components/TimedOptionsDialog';
import ClassicItemVerificationAlert from '../../verification/components/ClassicItemVerificationAlert';
import {
  getValidTimedOptionsTypes,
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
  getIsRentableType,
  isAgreementQuotaExceeded,
  isAgreementSaleBlocked,
  isImmediateOnSaleAllowed,
} from '../helper/UnifiedFeeSystemHelper';
import { useAgreementById } from '../hooks/useAgreementById';
import { useRestockState } from '../hooks/useRestockState';
import { useSelectableLicenseAgreements } from '../hooks/useSelectableLicenseAgreements';
import ItemAttributes from './ItemAttributes';
import ItemAttributesPostPublish from './ItemAttributesPostPublish';
import ItemDetails from './ItemDetails';
import type { LicensePickerProps } from './LicensePicker';
import NonSellableSavePanel from './NonSellableSavePanel';
import Pricing from './Pricing';
import PublishPanel from './PublishPanel';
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
  const [saleLocation, setSaleLocation] = useState<SaleLocationEnum>(1);
  const [selectedPlaces, setSelectedPlaces] = useState<string[]>([]);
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
  const licensingInfo = itemDetails?.item?.collectibleDetails?.licensingInfo;
  const hasLinkedAgreementFromReadPath =
    isAvatarItemLicensingEnabled &&
    licensingInfo?.state != null &&
    LICENSING_STATES_WITH_AGREEMENT.has(licensingInfo.state);
  const isItemCollectible = itemDetails?.item?.isCollectible ?? false;
  const { agreements: selectableAgreements } = useSelectableLicenseAgreements({
    creatorType: isGroup ? CreatorType.Group : CreatorType.User,
    creatorId: creatorTargetId != null ? creatorTargetId.toString() : '',
    enabled: isAvatarItemLicensingEnabled && !isItemCollectible,
  });
  const shouldShowLicensePicker =
    isAvatarItemLicensingEnabled &&
    (isItemCollectible ? hasLinkedAgreementFromReadPath : selectableAgreements.length > 0);
  const { agreement: agreementFromReadPathQuery } = useAgreementById({
    creatorType: isGroup ? CreatorType.Group : CreatorType.User,
    creatorId: creatorTargetId != null ? creatorTargetId.toString() : '',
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

  // No confirmed resale terms yet — still loading, the lookup failed, or the agreement wasn't
  // found. Used to fail the UI closed below; must never force a save value on its own.
  const isReadPathAgreementUnresolved =
    hasLinkedAgreementFromReadPath && !hydratedAgreementFromReadPath;
  // The agreement's resale terms override the creator's own choice once resolved. Read
  // hydratedAgreementFromReadPath directly (falling back to selectedAgreement) instead of only
  // selectedAgreement, which is one render behind via the effect above — using it alone would
  // let a Save click slip through in that gap with a stale, unenforced value. Any value other
  // than the agreement's explicit Allowed counts as restrictive. selectedAgreement can only be
  // set while the picker is rendered (i.e. the flag is on), so ignore it once the flag is off
  // rather than enforce terms from a pick made before it was turned off.
  const relevantAgreement = isAvatarItemLicensingEnabled
    ? (hydratedAgreementFromReadPath ?? selectedAgreement)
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
    isResaleKnownDisallowedByAgreement && !originalIsResellable ? false : isResellable;

  // Block publishing a new collectible once the agreement has hit its registered-item limit.
  const licenseAgreementQuotaExceeded = isAgreementQuotaExceeded(
    relevantAgreement?.revenueTargetCounts,
  );

  // Caps the scheduled-sale window to the linked/selected agreement's own start/end time.
  // Mount-once, matching ScheduleReleaseDialog's own `new Date(Date.now())` convention.
  // oxlint-disable-next-line react/purity -- this mount-time snapshot must not advance on rerenders
  const now = useMemo(() => new Date(Date.now()), []);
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
  const [showTimedOptionsDialog, setShowTimedOptionsDialog] = useState<boolean>(false);

  const isDurableType = getIsDurableType(
    itemDetails?.item?.marketplaceItemDetails?.assetDetails?.assetType,
    itemDetails?.item?.marketplaceItemDetails?.bundleDetails?.bundleType,
  );
  const isRentableType = getIsRentableType(
    itemDetails?.item?.marketplaceItemDetails?.assetDetails?.assetType,
    itemDetails?.item?.marketplaceItemDetails?.bundleDetails?.bundleType,
  );

  const [isRentableOptIn, setIsRentableOptIn] = useState<boolean | undefined>(
    isRentableType ? itemDetails?.item?.isRentalOptIn : undefined,
  );
  const [rentalPricingData, setRentalPricingData] = useState<
    RobloxItemConfigurationApiRentalOption[]
  >([]);
  const [regionalRentalPricingData, setRegionalRentalPricingData] = useState<
    RobloxItemConfigurationApiModelsMarketplaceItemRegionalRentalPrice[]
  >([]);

  const router = useRouter();
  const isPublishPage = router.pathname.includes('/publish');

  useEffect(() => {
    void getValidWearTimeTypes();
    void getValidTimedOptionsTypes();
  }, []);

  useEffect(() => {
    if (isLimited) {
      // oxlint-disable-next-line react/set-state-in-effect -- synchronize rental eligibility when the item type changes
      setIsRentableOptIn(undefined);
    } else if (isRentableType && itemDetails?.item?.isRentalOptIn !== undefined) {
      setIsRentableOptIn(itemDetails.item.isRentalOptIn);
    }
  }, [isLimited, isRentableType, itemDetails?.item?.isRentalOptIn]);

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
        isLimited,
      );
      setPriceFloor(priceFloorResponse?.priceFloorInRobux ?? 0);
      setPriceFloorDisplayName(priceFloorResponse?.displayName ?? '');
    };
    void getPriceFloor();
  }, [targetId, isLimited, isBundle]);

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
    // oxlint-disable-next-line react/preserve-manual-memoization -- preserve callback identity for the collectible-data initialization effect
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
    if (!description) {
      // oxlint-disable-next-line react/set-state-in-effect -- preserve the existing form-disabled state synchronization
      setIsSaveDisabled(true);
    } else {
      setIsSaveDisabled(false);
    }
  }, [description]);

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

  useEffect(() => {
    const fetchRentalPricingPreview = async () => {
      if (!isRentableOptIn) {
        return;
      }

      const response = await itemconfigurationClient.getRentalPricingPreview(
        isBundle,
        targetId,
        isLimited,
        optionalPriceFloor ?? priceFloor,
        priceOffset ?? 0,
        true,
      );

      setRegionalRentalPricingData(response.regionalRentalPrices ?? []);
      setRentalPricingData(response.rentalPrices ?? []);
    };

    void fetchRentalPricingPreview();
  }, [
    isRentableOptIn,
    isBundle,
    targetId,
    isLimited,
    optionalPriceFloor,
    priceFloor,
    priceOffset,
    isOptOutRegionalPricing,
  ]);

  const enableItemAttributes = useMemo(() => {
    return (
      (!isCollectible && scheduledSaleChanged) ||
      isOnSale ||
      (isCollectible && scheduledStartDate != null)
    );
  }, [isCollectible, isOnSale, scheduledSaleChanged, scheduledStartDate]);

  const itemAttributes = useMemo(() => {
    const displayInfoChanged =
      name !== itemDetails?.item?.name || description !== itemDetails?.item?.description;

    if (cannotBeSold) {
      return (
        <NonSellableSavePanel
          targetId={targetId}
          name={name}
          description={description}
          isBundle={isBundle}
          displayInfoChanged={displayInfoChanged}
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
            selectedAgreement,
            onSelect: handleAgreementSelect,
          }
        : null;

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
                    ? { ...licensePickerBaseProps, disabled: isItemCollectible }
                    : null
                }
                isBundle={isBundle}
                isLimited={isLimited}
                setIsLimited={setIsLimited}
                quantity={quantity}
                setQuantity={setQuantity}
                limit={limit}
                setLimit={setLimit}
                isFree={isFree}
                setIsFree={setIsFree}
                setPriceOffset={setPriceOffset}
                setOptionalPriceFloor={setOptionalPriceFloor}
                isResellable={isResellable}
                setIsResellable={setIsResellable}
                resaleDisallowedByAgreement={resaleDisallowedByAgreement}
                collectiblesMetadata={collectiblesMetadata}
                wearTime={wearTime}
                setWearTime={setWearTime}
                usedWearTimes={usedWearTimes}
                isDurableType={isDurableType}
                isCollectible={isCollectible}
                isRentableType={isRentableType}
                isRentableOptIn={isRentableOptIn}
                setIsRentableOptIn={setIsRentableOptIn}
              />
            ) : (
              <ItemAttributesPostPublish
                is2dAsset={is2dAsset}
                licensePickerProps={
                  licensePickerBaseProps ? { ...licensePickerBaseProps, disabled: true } : null
                }
                isLimited={isLimited}
                quantity={quantity}
                setQuantity={setQuantity}
                originalQuantity={originalQuantity}
                limit={limit}
                setLimit={setLimit}
                initialLimit={initialLimit}
                isFree={isFree}
                isResellable={isResellable}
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
                isRentableType={isRentableType}
                isRentableOptIn={isRentableOptIn}
                setIsRentableOptIn={setIsRentableOptIn}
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
            isFree={isFree}
            is2dAsset={is2dAsset}
            isLimited={isLimited}
            isOptOutRegionalPricing={isOptOutRegionalPricing}
            setIsOptOutRegionalPricing={setIsOptOutRegionalPricing}
            priceOffset={priceOffset}
            setPriceOffset={setPriceOffset}
            optionalPriceFloor={optionalPriceFloor}
            setOptionalPriceFloor={setOptionalPriceFloor}
            itemTypeString={itemType}
            collectiblesMetadata={collectiblesMetadata}
            priceFloor={priceFloor}
            priceFloorDisplayName={priceFloorDisplayName}
            targetId={targetId}
            itemDetails={itemDetails}
            name={name}
            isRentableOptIn={isRentableOptIn}
            rentalPricingData={rentalPricingData}
            regionalRentalPricingData={regionalRentalPricingData}
            setShowTimedOptionsDialog={setShowTimedOptionsDialog}
          />
          <Divider className='margin-y-[40px]' />
          <SaleLocationAndRevenue
            isBundle={isBundle}
            targetId={targetId.toString()}
            isLimited={isLimited}
            saleLocation={saleLocation}
            setSaleLocation={setSaleLocation}
            selectedPlaces={selectedPlaces}
            setSelectedPlaces={setSelectedPlaces}
            availablePlaces={availablePlaces}
            setAvailablePlaces={setAvailablePlaces}
            priceOffset={priceOffset ?? 0}
            minimumPrice={optionalPriceFloor ?? 1}
            isFree={isFree}
            isAvatarItemLicensingEnabled={isAvatarItemLicensingEnabled}
            licenseId={relevantAgreement?.licenseId ?? undefined}
          />
        </div>
        <Divider className='margin-y-[40px]' />

        {!isCollectible ? (
          <PublishPanel
            isOnSale={isOnSale}
            itemType={itemType}
            isBundle={isBundle}
            isLimited={isLimited}
            isGroup={isGroup || false}
            creatorTargetId={creatorTargetId}
            targetId={targetId}
            quantity={quantity}
            limit={limit}
            isResellable={effectiveIsResellable}
            priceOffset={priceOffset}
            optionalPriceFloor={optionalPriceFloor}
            isFree={isFree}
            saleLocation={saleLocation}
            selectedPlaces={selectedPlaces}
            name={name}
            description={description}
            scheduledStartDate={scheduledStartDate}
            scheduledEndDate={scheduledEndDate}
            optOutFromRegionalPricing={isOptOutRegionalPricing}
            wearTime={wearTime}
            isRentableOptIn={isRentableOptIn}
            priceFloor={priceFloor}
            itemDetails={itemDetails}
            agreementId={relevantAgreement?.id ?? undefined}
            licenseAgreementName={getAgreementDisplayName(relevantAgreement)}
            licenseAgreementQuotaExceeded={licenseAgreementQuotaExceeded}
            isLicensedSaleBlocked={isLicensedSaleBlocked}
            agreementWindow={agreementWindow}
          />
        ) : (
          <SavePanel
            updateDisplayInfoOnly={cannotBeSold}
            isBundle={isBundle}
            targetId={targetId}
            name={name}
            description={description}
            collectibleItemId={collectibleItemId}
            isOnSale={isOnSale}
            limit={limit}
            isResellable={effectiveIsResellable}
            originalIsResellable={originalIsResellable}
            optionalPriceFloor={optionalPriceFloor}
            priceOffset={priceOffset}
            isFree={isFree}
            saleLocation={saleLocation}
            selectedPlaces={selectedPlaces}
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
            optOutFromRegionalPricing={isOptOutRegionalPricing}
            isRentableOptIn={isRentableOptIn}
            displayInfoChanged={displayInfoChanged}
            quantity={quantity}
            originalQuantity={originalQuantity}
            restockingFee={restockingFee}
            setQuantity={setQuantity}
            setOriginalQuantity={setOriginalQuantity}
            setLastRestockedTime={setLastRestockedTime}
            maxRestockQuantityPerOp={maxRestockQuantityPerOp}
          />
        )}

        <TimedOptionsDialog
          showTimedOptionsDialog={showTimedOptionsDialog}
          setShowTimedOptionsDialog={setShowTimedOptionsDialog}
          rentalPricingData={rentalPricingData}
        />
      </div>
    );
    // oxlint-disable-next-line react/preserve-manual-memoization -- preserve this large form subtree across unrelated parent renders
  }, [
    name,
    itemDetails,
    description,
    cannotBeSold,
    isDurableType,
    isPublishPage,
    isCollectible,
    is2dAsset,
    isBundle,
    isLimited,
    quantity,
    limit,
    isFree,
    isResellable,
    effectiveIsResellable,
    collectiblesMetadata,
    wearTime,
    usedWearTimes,
    isRentableType,
    isRentableOptIn,
    initialLimit,
    originalIsResellable,
    targetId,
    enableItemAttributes,
    isOptOutRegionalPricing,
    priceOffset,
    optionalPriceFloor,
    itemType,
    priceFloor,
    priceFloorDisplayName,
    rentalPricingData,
    regionalRentalPricingData,
    saleLocation,
    selectedPlaces,
    availablePlaces,
    isOnSale,
    isGroup,
    creatorTargetId,
    scheduledStartDate,
    scheduledEndDate,
    collectibleItemId,
    isSaveDisabled,
    scheduledSaleChanged,
    showTimedOptionsDialog,
    originalQuantity,
    hasBeenRestocked,
    restockingFee,
    restockEligible,
    setOriginalQuantity,
    restockIneligibilityReason,
    resaleUnlockTime,
    maxRestockQuantityPerOp,
    selectedAgreement,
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
  ]);

  return (
    <div className='xxlarge:padding-right-[10%] width-full max-width-[1800px]'>
      {!isCollectible &&
        !cannotBeSold &&
        (is2dAsset ? <ClassicItemVerificationAlert /> : <VerificationAlert />)}
      <ItemDetails
        cannotBeSold={cannotBeSold}
        isBundle={isBundle}
        isCollectible={isCollectible}
        isOnSale={isOnSale}
        setIsOnSale={handleSetIsOnSale}
        name={name}
        setName={setName}
        description={description}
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
      />
      {itemAttributes}
    </div>
  );
}

export default UnifiedFeeSystemContainer;
