import {
  ApiPermissionStatus,
  AssetConsumerAction,
  SubjectType,
} from '@rbx/client-asset-permissions-api/v1';
import { Restriction } from '@rbx/client-marketplace-publishing-requirements-api/v1';
import { ToolboxVisibilityStatus } from '@rbx/client-toolbox-service/v1';
import assetPermissionsApiClient from '@modules/clients/assetPermissions';
import developClient from '@modules/clients/develop';
import gamesClient from '@modules/clients/games';
import type { DeveloperItemDistributionQuota } from '@modules/clients/publish';
import publishClient, { QuotaDuration } from '@modules/clients/publish';
import AssetCreator from '@modules/miscellaneous/common/enums/AssetCreator';
import Creator from '@modules/miscellaneous/common/enums/Creator';
import { toCreator } from '@modules/miscellaneous/utils/assetCreatorUtils';
import { isValidEnumValue } from '@modules/miscellaneous/utils/enumUtils';
import { buildCreationsUrl, CREATIONS_BASE_PATH } from '../../common/utils/creationsSectionRoutes';
import type { DefaultDeveloperItemRequest, PermissionAllowedUniverseDetailsType } from './types';
import type { DeveloperItemDetails } from './types';

export const postDeveloperItemDetails = (
  id: string,
  data: DefaultDeveloperItemRequest,
): Promise<void> => {
  return developClient.updateAsset(parseInt(id, 10), {
    ...data,
  });
};

export const getDeveloperItemDistributionQuota = async (
  assetType: string,
): Promise<DeveloperItemDistributionQuota> => {
  const response = await publishClient.getAssetQuotas(
    'RateLimitCreatorMarketplaceDistribute',
    assetType,
  );
  const quota = response.quotas?.[0];
  if (
    quota &&
    typeof quota.usage !== 'undefined' &&
    typeof quota.capacity !== 'undefined' &&
    typeof quota.duration !== 'undefined' &&
    isValidEnumValue(QuotaDuration, quota.duration)
  ) {
    return {
      capacity: quota.capacity,
      duration: quota.duration,
      expirationTime: quota.expirationTime ? new Date(quota.expirationTime) : undefined,
      usage: quota.usage,
    };
  }
  throw new Error('empty quota');
};

export const getAssetPermissions = async (assetId: number) => {
  const response = await assetPermissionsApiClient.getAssetPermissions(assetId);
  return response;
};

export const getUniverseHasPermission = async (assetId: number, universeIds: number[]) => {
  const response = await assetPermissionsApiClient.batchCheckAssetPermissions(
    universeIds.map((value) => {
      return {
        assetId,
        subject: SubjectType.Universe,
        subjectId: value.toString(),
        permissionType: AssetConsumerAction.Use,
      };
    }),
  );

  return response;
};

export const getUserHasEditPermissionForAsset = async (
  userId: number,
  assetId: number,
): Promise<boolean> => {
  const response = await assetPermissionsApiClient.batchCheckAssetPermissions([
    {
      assetId,
      subject: SubjectType.User,
      subjectId: userId.toString(),
      permissionType: AssetConsumerAction.Edit,
    },
  ]);
  if (!response || response.length < 1 || response[0].error) {
    const errorMessage =
      response?.[0]?.error?.message ?? 'Something went wrong fetching asset edit permissions';
    throw new Error(errorMessage);
  }
  return response[0].value?.status === ApiPermissionStatus.HasPermission;
};

export const getExperienceDetails = async (universeIds: number[]) => {
  if (universeIds.length === 0) {
    return null;
  }
  const universeDetails = await gamesClient.getDetails(universeIds);
  if (universeDetails.data && universeDetails.data.length > 0) {
    return universeDetails.data
      .filter(
        (item) =>
          item &&
          item.id &&
          item.name &&
          item.creator &&
          item.creator.name &&
          // Needed to tell same-account from cross-account sharing
          item.creator.id &&
          item.creator.type,
      )
      .map((universe) => {
        const details = {
          universeId: universe.id,
          experienceName: universe.name,
          creatorName: universe.creator?.name,
          creatorId: universe.creator?.id,
          creatorType: universe.creator?.type,
        };
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- pre-existing: filter guarantees fields exist
        return details as PermissionAllowedUniverseDetailsType;
      });
  }
  return null;
};

/**
 * Returns the item with its owner as the account (`Creator`) that configure forms act as, or null
 * when the owner isn't an account, such as an experience.
 */
export const toAccountOwnedItem = (
  developerItemDetails: DeveloperItemDetails<AssetCreator>,
): DeveloperItemDetails | null => {
  const creatorType = toCreator(developerItemDetails.creator.type);
  if (!creatorType) {
    return null;
  }
  return {
    ...developerItemDetails,
    creator: { id: developerItemDetails.creator.id, type: creatorType },
  };
};

export const getBackToCreationsPageLink = (
  developerItemDetails: DeveloperItemDetails<AssetCreator | Creator> | null,
) => {
  if (!developerItemDetails?.type) {
    return buildCreationsUrl();
  }
  const { creator } = developerItemDetails;
  switch (creator.type) {
    case AssetCreator.User:
    case Creator.User:
      return buildCreationsUrl({ activeTab: developerItemDetails.type });
    case AssetCreator.Group:
    case Creator.Group:
      return buildCreationsUrl({ activeTab: developerItemDetails.type, groupId: creator.id });
    case AssetCreator.Experience:
      // TODO(STM-10359): Link to the experience's inventory page once Creator Hub has one.
      return `${CREATIONS_BASE_PATH}/experiences/${creator.id}/overview`;
    default: {
      const unhandled: never = creator.type;
      return unhandled;
    }
  }
};

export enum DistributionErrorState {
  AssetNotPublic = 'AssetNotPublic',
  UserNotVerified = 'UserNotVerified',
  InvalidAssetType = 'InvalidAssetType',
  PotentialPolicyViolation = 'PotentialPolicyViolation',
  IneligibleFiatSeller = 'IneligibleFiatSeller',
  Other = 'Other',
  Unauthorized = 'Unauthorized',
  NotStarted = 'NotStarted',
  NotStartedAudioDistribution = 'NotStartedAudioDistribution',
  Approved = 'Approved',
  PackageIneligible = 'PackageIneligible',
  RightsClaim = 'RightsClaim',
  CompositeAssetBrokenDependencies = 'CompositeAssetBrokenDependencies',
  CompositeAssetIneligibleDependencies = 'CompositeAssetIneligibleDependencies',
  CompositeAssetDependenciesLimit = 'CompositeAssetDependenciesLimit',
  HiddenFromSearch = 'HiddenFromSearch',
  IneligiblePublisher = 'IneligiblePublisher',
  NoPublishedVersion = 'NoPublishedVersion',
}

export const getDistributionErrorStateForRestrictions = (
  publishingRestrictions: Restriction[],
  userCanPublish: boolean,
  pricingRestrictions: Restriction[],
  userCanPrice: boolean,
  assetTypeIsMonetizable: boolean,
  isBackendFiatProductPriced: boolean,
  visibilityStatus: ToolboxVisibilityStatus | undefined,
): DistributionErrorState | undefined => {
  // A draft asset has no published version, so it cannot be distributed at all and no other
  // restriction is actionable until it is published. This takes precedence over every other check.
  if (publishingRestrictions.includes(Restriction.NoPublishedVersion)) {
    return DistributionErrorState.NoPublishedVersion;
  }
  // This needs to before the check for broken composite assets, as if this Restriction is present,
  // The asset can NEVER be fixed, and an entirely new one must be uploaded.
  if (publishingRestrictions.includes(Restriction.CompositeAssetSubcomponentsRestricted)) {
    return DistributionErrorState.CompositeAssetIneligibleDependencies;
  }
  if (
    publishingRestrictions.includes(Restriction.CompositeAssetBrokenUnknownPermissions) ||
    publishingRestrictions.includes(Restriction.CompositeAssetBrokenReferencedAssetNotFound)
  ) {
    return DistributionErrorState.CompositeAssetBrokenDependencies;
  }
  if (publishingRestrictions.includes(Restriction.CompositeAssetBrokenDependenciesLimit)) {
    return DistributionErrorState.CompositeAssetDependenciesLimit;
  }
  if (
    publishingRestrictions.includes(Restriction.AgeVerification) ||
    publishingRestrictions.includes(Restriction.Moderation)
  ) {
    return DistributionErrorState.IneligiblePublisher;
  }
  if (publishingRestrictions.includes(Restriction.SafetyStatus)) {
    return DistributionErrorState.PotentialPolicyViolation;
  }
  if (publishingRestrictions.includes(Restriction.AssetType)) {
    return DistributionErrorState.InvalidAssetType;
  }
  if (publishingRestrictions.includes(Restriction.Authorization)) {
    return DistributionErrorState.Unauthorized;
  }
  if (publishingRestrictions.includes(Restriction.Packages)) {
    return DistributionErrorState.PackageIneligible;
  }
  // If the user can't publish but it's not for a restriction we have a custom error message for, use the generic one
  if (!userCanPublish) {
    return DistributionErrorState.Other;
  }
  // All cases below are for onboarded users.

  // If the user is onboarded and is configuring a paid asset, we specifically check for the following pricing restrictions and redirect them to the onboarding page.
  if (
    isBackendFiatProductPriced &&
    (pricingRestrictions.includes(Restriction.Moderation) ||
      pricingRestrictions.includes(Restriction.ModerationHistory) ||
      pricingRestrictions.includes(Restriction.TwoStepVerification) ||
      pricingRestrictions.includes(Restriction.Verification))
  ) {
    return DistributionErrorState.IneligibleFiatSeller;
  }
  // If the asset has received a Rights Claim, we show a specific error message
  if (
    publishingRestrictions.includes(Restriction.RightsClaim) ||
    pricingRestrictions.includes(Restriction.RightsClaim)
  ) {
    return DistributionErrorState.RightsClaim;
  }
  // If the user can't price a fiat product, but it's not for a restriction we have a custom error message for, use the generic one
  if (!userCanPrice && isBackendFiatProductPriced) {
    return DistributionErrorState.Other;
  }
  // Hidden means asset is not visible in Creator Store Search but is distributable
  if (visibilityStatus === ToolboxVisibilityStatus.Hidden) {
    return DistributionErrorState.HiddenFromSearch;
  }
  return undefined;
};
