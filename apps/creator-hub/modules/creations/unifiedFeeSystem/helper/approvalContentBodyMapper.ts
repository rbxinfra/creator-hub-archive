import type {
  AgreementsSubmitForApprovalRequest,
  ContentApprovalResponseCollectibleListing,
} from '@rbx/client-content-licensing-api/v1';
import {
  ApprovalSubmissionSaleLocationType,
  ContentApprovalItemType,
  ContentApprovalResaleRestriction,
  ContentApprovalSaleLocationType,
} from '@rbx/client-content-licensing-api/v1';
import type {
  RobloxItemConfigurationApiModelsRequestCollectiblesSaleLocationConfigurationModel,
  RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequest,
} from '@rbx/client-itemconfiguration/v1';
import {
  RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestPublishingTypeEnum,
  RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestResaleRestrictionEnum,
  RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestTargetTypeEnum,
} from '@rbx/client-itemconfiguration/v1';
import {
  DefaultMaxCollectiblePrice,
  mapSaleLocationToType,
  SaleLocationEnum,
} from './UnifiedFeeSystemConstants';

export interface PublishCollectiblePayloadInput {
  targetId: number;
  isBundle: boolean;
  isLimited: boolean;
  isGroup: boolean;
  creatorTargetId: number | undefined;
  publisherUserId: number | undefined;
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
  optOutFromRegionalPricing: boolean;
  agreementId?: string;
}

/**
 * Approval-gated subset of Item Configuration's flat PublishCollectibleItemRequest JSON payload.
 * Shared between live publishing and IP holder approval submission so both stay aligned.
 */
export type ApprovalPublishContentBody = Omit<
  RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequest,
  'idempotencyToken' | 'agreedPublishingFee' | 'onSaleTime' | 'offSaleTime' | 'isRentalOptIn'
>;

export type ApprovalCollectibleListingSubmission =
  AgreementsSubmitForApprovalRequest['collectibleListing'];

export type ApprovalCollectibleListingSubmissionInput = Pick<
  PublishCollectiblePayloadInput,
  | 'name'
  | 'description'
  | 'isLimited'
  | 'quantity'
  | 'limit'
  | 'isFree'
  | 'optionalPriceFloor'
  | 'priceOffset'
  | 'isResellable'
  | 'saleLocation'
  | 'selectedPlaces'
  | 'optOutFromRegionalPricing'
>;

export interface HydratedApprovalFields {
  name: string;
  description: string;
  isLimited: boolean;
  quantity: number | undefined;
  limit: number | undefined;
  isFree: boolean;
  optionalPriceFloor: number | undefined;
  priceOffset: number | undefined;
  isResellable: boolean;
  saleLocation: SaleLocationEnum;
  selectedPlaces: string[];
  isOptOutRegionalPricing: boolean;
}

// Item Configuration requires paid items to have a minimum price of at least 1 Robux; a stored
// floor of 1 represents "no custom floor" in the Configure form and rebuilds back to 1 on publish.
export const DEFAULT_PAID_MINIMUM_PRICE = 1;

// Matches Item Configuration's CollectiblesRequestValidator.QuantityLimitUpperLimit.
const MAX_LIMITED_QUANTITY_PER_USER = 500;

// Matches ItemDetails maxLength and Item Configuration's MosaicSettings character limits.
const MAX_ITEM_NAME_LENGTH = 50;
const MAX_ITEM_DESCRIPTION_LENGTH = 1000;

// Only the four sale locations Creator Hub can publish are mapped; the listing's other values
// (MyExperiencesOnly, ShopAndMyExperiences, ExperiencesById) can't be represented in the form.
const LISTING_SALE_LOCATION_TO_ENUM: ReadonlyMap<
  ContentApprovalSaleLocationType,
  SaleLocationEnum
> = new Map([
  [
    ContentApprovalSaleLocationType.ShopAndAllExperiences,
    SaleLocationEnum.MarketplaceAndAllExperiences,
  ],
  [
    ContentApprovalSaleLocationType.ExperiencesDevApiOnly,
    SaleLocationEnum.ExperiencesAndDevAPIOnly,
  ],
  [ContentApprovalSaleLocationType.ShopOnly, SaleLocationEnum.MarketplaceOnly],
  [
    ContentApprovalSaleLocationType.ShopAndExperiencesById,
    SaleLocationEnum.MarketplaceAndExperiencesById,
  ],
]);

const SALE_LOCATION_ENUM_TO_SUBMISSION: ReadonlyMap<
  SaleLocationEnum,
  ApprovalSubmissionSaleLocationType
> = new Map([
  [
    SaleLocationEnum.MarketplaceAndAllExperiences,
    ApprovalSubmissionSaleLocationType.ShopAndAllExperiences,
  ],
  [
    SaleLocationEnum.ExperiencesAndDevAPIOnly,
    ApprovalSubmissionSaleLocationType.ExperiencesDevApiOnly,
  ],
  [SaleLocationEnum.MarketplaceOnly, ApprovalSubmissionSaleLocationType.ShopOnly],
  [
    SaleLocationEnum.MarketplaceAndExperiencesById,
    ApprovalSubmissionSaleLocationType.ShopAndExperiencesById,
  ],
]);

const SUBMISSION_SALE_LOCATION_TO_RESPONSE: ReadonlyMap<
  ApprovalSubmissionSaleLocationType,
  ContentApprovalSaleLocationType
> = new Map([
  [
    ApprovalSubmissionSaleLocationType.ShopAndAllExperiences,
    ContentApprovalSaleLocationType.ShopAndAllExperiences,
  ],
  [
    ApprovalSubmissionSaleLocationType.ExperiencesDevApiOnly,
    ContentApprovalSaleLocationType.ExperiencesDevApiOnly,
  ],
  [ApprovalSubmissionSaleLocationType.ShopOnly, ContentApprovalSaleLocationType.ShopOnly],
  [
    ApprovalSubmissionSaleLocationType.ShopAndExperiencesById,
    ContentApprovalSaleLocationType.ShopAndExperiencesById,
  ],
]);

function isOptionalNonNegativeInteger(value: number | null | undefined): boolean {
  return value == null || (Number.isInteger(value) && value >= 0);
}

/**
 * Builds the canonical flat Item Configuration publish payload for the approval-gated fields.
 * Callers publishing directly to Item Configuration spread this object with publish-only fields
 * (`idempotencyToken`, `agreedPublishingFee`, `onSaleTime`, `offSaleTime`, `isRentalOptIn`).
 */
export function buildPublishCollectiblePayload(
  input: PublishCollectiblePayloadInput,
): ApprovalPublishContentBody {
  const {
    targetId,
    isBundle,
    isLimited,
    isGroup,
    creatorTargetId,
    publisherUserId,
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
  } = input;

  const saleLocationConfiguration: RobloxItemConfigurationApiModelsRequestCollectiblesSaleLocationConfigurationModel =
    {
      saleLocationType: mapSaleLocationToType(saleLocation),
      places:
        saleLocation === SaleLocationEnum.ExperiencesAndDevAPIOnly ||
        saleLocation === SaleLocationEnum.MarketplaceAndExperiencesById
          ? selectedPlaces.map(Number)
          : [],
    };

  let priceInRobux: number;
  if (isFree) {
    priceInRobux = 0;
  } else if (optionalPriceFloor && optionalPriceFloor > 0) {
    priceInRobux = optionalPriceFloor;
  } else {
    priceInRobux = DEFAULT_PAID_MINIMUM_PRICE;
  }

  return {
    targetId,
    targetType: isBundle
      ? RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestTargetTypeEnum.NUMBER_1
      : RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestTargetTypeEnum.NUMBER_0,
    publishingType: isLimited
      ? RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestPublishingTypeEnum.NUMBER_1
      : RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestPublishingTypeEnum.NUMBER_2,
    creatorUserId: isGroup ? undefined : creatorTargetId,
    creatorGroupId: isGroup ? creatorTargetId : undefined,
    publisherUserId: isGroup ? publisherUserId : undefined,
    quantity: isLimited ? (quantity ?? 0) : 0,
    quantityLimitPerUser: isLimited ? (limit ?? 0) : 0,
    resaleRestriction: isResellable
      ? RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestResaleRestrictionEnum.NUMBER_1
      : RobloxItemConfigurationApiModelsRequestPublishCollectibleItemRequestResaleRestrictionEnum.NUMBER_2,
    priceInRobux,
    priceOffset: isFree ? 0 : (priceOffset ?? 0),
    isFree,
    optOutFromRegionalPricing: !isLimited && (optOutFromRegionalPricing ?? false),
    saleLocationConfiguration,
    name,
    description,
    agreementId,
  };
}

/**
 * Serializes the 12 approval-gated Configure form fields into the typed `collectibleListing`
 * payload sent to `POST /v1/account/{accountId}/agreement/{agreementId}/approvals`.
 */
export function buildApprovalCollectibleListingSubmission(
  input: ApprovalCollectibleListingSubmissionInput,
): ApprovalCollectibleListingSubmission {
  const {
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
  } = input;

  const saleLocationType = SALE_LOCATION_ENUM_TO_SUBMISSION.get(saleLocation);
  if (saleLocationType === undefined) {
    throw new Error('Unsupported sale location for approval submission');
  }

  const requiresPlaces =
    saleLocation === SaleLocationEnum.ExperiencesAndDevAPIOnly ||
    saleLocation === SaleLocationEnum.MarketplaceAndExperiencesById;

  const submission: ApprovalCollectibleListingSubmission = {
    name,
    description,
    collectibleItemType: isLimited
      ? ContentApprovalItemType.Limited
      : ContentApprovalItemType.NonLimited,
    quantity: isLimited ? (quantity ?? 0) : 0,
    resaleRestriction: isResellable
      ? ContentApprovalResaleRestriction.None
      : ContentApprovalResaleRestriction.Disabled,
    saleLocationType,
    priceConfiguration: isFree
      ? { free: {} }
      : {
          dynamicPrice: {
            minimumPrice:
              optionalPriceFloor && optionalPriceFloor > 0
                ? optionalPriceFloor
                : DEFAULT_PAID_MINIMUM_PRICE,
            priceOffset: priceOffset ?? 0,
            optOutFromRegionalPricing: !isLimited && optOutFromRegionalPricing,
          },
        },
  };

  if (isLimited && limit != null && limit > 0) {
    submission.quantityLimitPerUser = limit;
  }

  if (requiresPlaces) {
    submission.placeIds = selectedPlaces.map(Number);
  }

  return submission;
}

/**
 * Projects a typed submission listing into the `ContentApprovalResponseCollectibleListing` shape
 * returned by `GET /v1/account/{accountId}/content-approval`. Used to populate the React Query
 * cache immediately on `204 No Content` submit success so fields lock with zero gap while the
 * authoritative refetch runs.
 */
export function toApprovalResponseCollectibleListing(
  submission: ApprovalCollectibleListingSubmission,
): ContentApprovalResponseCollectibleListing {
  return {
    name: submission.name,
    description: submission.description,
    collectibleItemType: submission.collectibleItemType,
    priceConfiguration: submission.priceConfiguration.free
      ? { free: {} }
      : {
          dynamicPrice: submission.priceConfiguration.dynamicPrice
            ? {
                minimumPrice: submission.priceConfiguration.dynamicPrice.minimumPrice,
                priceOffset: submission.priceConfiguration.dynamicPrice.priceOffset,
                optOutFromRegionalPricing:
                  submission.priceConfiguration.dynamicPrice.optOutFromRegionalPricing,
              }
            : null,
        },
    quantity: submission.quantity,
    quantityLimitPerUser: submission.quantityLimitPerUser ?? 0,
    resaleRestriction: submission.resaleRestriction,
    saleLocationType: SUBMISSION_SALE_LOCATION_TO_RESPONSE.get(submission.saleLocationType) ?? null,
    placeIds: submission.placeIds ?? [],
  };
}

/**
 * Validates and extracts the 12 Configure form fields from a content approval's typed
 * collectibleListing. The server omits empty and zero values (empty name/description, zero
 * quantity, minimum price, or price offset, a false regional-pricing opt-out, and empty place
 * IDs). Omitted name/description parse as empty strings (callers enforce non-blank copy and
 * item-context rules such as disallowing free Limited bundles), while invalid listing values
 * (oversized name/description, negative or fractional stock/limit/price fields, omitted/zero
 * Limited quantity, Limited per-user limit above 500, Limited regional-pricing opt-out,
 * NonLimited stock/limit/free/resale settings, omitted/zero paid dynamic minimum price, paid
 * dynamic minimum price or price offset above maxCollectiblePrice, or a place list that does
 * not match the sale location) return null so callers degrade safely.
 */
export function parseApprovalCollectibleListing(
  listing: ContentApprovalResponseCollectibleListing | null | undefined,
  maxCollectiblePrice: number = DefaultMaxCollectiblePrice,
): HydratedApprovalFields | null {
  if (listing == null) {
    return null;
  }

  const {
    name,
    description,
    collectibleItemType,
    priceConfiguration,
    quantity,
    quantityLimitPerUser,
    resaleRestriction,
    saleLocationType,
    placeIds,
  } = listing;

  const resolvedName = name ?? '';
  const resolvedDescription = description ?? '';
  if (
    resolvedName.length > MAX_ITEM_NAME_LENGTH ||
    resolvedDescription.length > MAX_ITEM_DESCRIPTION_LENGTH
  ) {
    return null;
  }

  if (
    collectibleItemType !== ContentApprovalItemType.Limited &&
    collectibleItemType !== ContentApprovalItemType.NonLimited
  ) {
    return null;
  }
  const isLimited = collectibleItemType === ContentApprovalItemType.Limited;

  if (
    !isOptionalNonNegativeInteger(quantity) ||
    (isLimited && (quantity ?? 0) <= 0) ||
    !isOptionalNonNegativeInteger(quantityLimitPerUser) ||
    (isLimited && (quantityLimitPerUser ?? 0) > MAX_LIMITED_QUANTITY_PER_USER)
  ) {
    return null;
  }

  if (priceConfiguration == null) {
    return null;
  }
  const isFree = priceConfiguration.free != null;
  const dynamicPrice = isFree ? {} : priceConfiguration.dynamicPrice;
  if (dynamicPrice == null) {
    return null;
  }
  const { minimumPrice, priceOffset, optOutFromRegionalPricing } = dynamicPrice;
  if (
    !isOptionalNonNegativeInteger(minimumPrice) ||
    (!isFree &&
      ((minimumPrice ?? 0) < DEFAULT_PAID_MINIMUM_PRICE ||
        (minimumPrice ?? 0) > maxCollectiblePrice)) ||
    !isOptionalNonNegativeInteger(priceOffset) ||
    (!isFree && (priceOffset ?? 0) > maxCollectiblePrice) ||
    (isLimited && optOutFromRegionalPricing === true)
  ) {
    return null;
  }

  if (
    resaleRestriction !== ContentApprovalResaleRestriction.None &&
    resaleRestriction !== ContentApprovalResaleRestriction.Disabled
  ) {
    return null;
  }

  if (
    !isLimited &&
    ((quantity ?? 0) !== 0 ||
      (quantityLimitPerUser ?? 0) !== 0 ||
      isFree ||
      resaleRestriction === ContentApprovalResaleRestriction.None)
  ) {
    return null;
  }

  if (saleLocationType == null) {
    return null;
  }
  const saleLocation = LISTING_SALE_LOCATION_TO_ENUM.get(saleLocationType);
  if (saleLocation === undefined) {
    return null;
  }

  const requiresPlaces =
    saleLocation === SaleLocationEnum.ExperiencesAndDevAPIOnly ||
    saleLocation === SaleLocationEnum.MarketplaceAndExperiencesById;
  const places = placeIds ?? [];
  const hasPlaces = places.length > 0;
  if (
    requiresPlaces !== hasPlaces ||
    places.some((place) => !Number.isInteger(place) || place <= 0)
  ) {
    return null;
  }
  const selectedPlaces = places.map((place) => place.toString());

  return {
    name: resolvedName,
    description: resolvedDescription,
    isLimited,
    quantity: isLimited && quantity != null && quantity > 0 ? quantity : undefined,
    limit:
      isLimited && quantityLimitPerUser != null && quantityLimitPerUser > 0
        ? quantityLimitPerUser
        : undefined,
    isFree,
    optionalPriceFloor:
      !isFree && minimumPrice != null && minimumPrice > DEFAULT_PAID_MINIMUM_PRICE
        ? minimumPrice
        : undefined,
    priceOffset: !isFree && priceOffset != null ? priceOffset : undefined,
    isResellable: resaleRestriction === ContentApprovalResaleRestriction.None,
    saleLocation,
    selectedPlaces,
    isOptOutRegionalPricing: !isLimited && optOutFromRegionalPricing === true,
  };
}
