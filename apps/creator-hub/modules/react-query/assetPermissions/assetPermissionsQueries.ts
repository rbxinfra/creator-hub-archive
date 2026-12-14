import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  GetAssetAccessPropertiesRequest,
  GetAssetDependenciesResult,
  GetAssetDependenciesResultCreator,
  CreatorType,
} from '@rbx/client-asset-permissions-api/v1';
import {
  AssetGrantableAction,
  EligibilityStatus,
  MetadataState,
  SubjectType,
} from '@rbx/client-asset-permissions-api/v1';
import assetPermissionsApiClient from '@modules/clients/assetPermissions';
import Asset from '@modules/miscellaneous/common/enums/Asset';
import { AssetDependencyFilter, getFilteredDependencies } from './assetDependencyFilters';
import useFetchDependencyCreatorInfo from './assetPermissionsHelperQueries';

// NOTE: This is needed to prevent query key clashes since the query key isn’t affected by which file it is in.
const KEY_PREFIX = 'assetsPermissionApi_';

const POLLING_INTERVAL_MS = 1000;

export enum AssetPrivacyLevel {
  Restricted = 'Restricted',
  OpenUse = 'OpenUse',
}

// These asset types are not onboarded to Asset Access Control (AAC), but are still considered Restricted
export const NON_AAC_ASSET_TYPES = [
  Asset.Plugin, // Although plugins are not an AAC asset type, they are quasi-restricted
];

// The asset types have user-updatable access status, subject to restrictions
// These restrictions include (may not be exhaustive):
// - Must be opted into Asset Access Control (otherwise, these assets are always
//   OpenUse)
// - Decals can only be made OpenUse if their underlying Image child is OpenUse
export const USER_UPDATABLE_ACCESS_STATUS_ASSET_TYPES = [Asset.Decal, Asset.Image, Asset.Mesh];

// Eligibility status (CanDistributeOnStore, CanShareWithCollaborators, CanSetToOpenUse) is only calculated for Creator Store composite assets
const ASSET_TYPES_ENABLED_FOR_ELIGIBILITY_STATUS = [Asset.Decal, Asset.MeshPart, Asset.Model];

function getAssetEligibilityStatusKey(assetId: number) {
  return [`${KEY_PREFIX}getAssetActionEligibilityStatus`, assetId];
}

function getAssetOpenUseKey(assetId: number) {
  return [`${KEY_PREFIX}getAssetOpenUse`, assetId];
}

// Asset privacy and asset draft status are read from the same creator settings response, so they share one request.
function getUserCreatorSettingsKey(userId: number) {
  return [`${KEY_PREFIX}getUserCreatorSettings`, userId];
}

function getGroupCreatorSettingsKey(groupId: number) {
  return [`${KEY_PREFIX}getGroupCreatorSettings`, groupId];
}

type CreatorSettingsResponse = Awaited<
  ReturnType<typeof assetPermissionsApiClient.getUserPermissionSettings>
>;

function toAssetPrivacyLevel(settings: CreatorSettingsResponse) {
  return settings.createAssetsAsRestricted === false
    ? AssetPrivacyLevel.OpenUse
    : AssetPrivacyLevel.Restricted;
}

function toAssetDraftStatusEnabled(settings: CreatorSettingsResponse) {
  return settings.createAssetsAsDraft === true;
}

// Asset draft status readers mount alongside or after the page's own creator settings query (e.g. the user page's
// Asset Draft Status section), and saves write their response into the cache, so they don't refetch on mount.
// Asset privacy readers keep the default, so remounting still picks up changes made elsewhere.
const DRAFT_STATUS_REFETCH_ON_MOUNT = false;

export type ExtendedGetAssetDependenciesResult = GetAssetDependenciesResult & {
  creatorName?: string;
};

export function useGetAssetDependencies(
  assetId: number,
  assetDependencyFilter: AssetDependencyFilter = AssetDependencyFilter.All,
  includeAccessStatus = false,
  includeCreatorName = false,
  parentCreator: { id: number; type: CreatorType } | null = null,
  enabled = true,
  mountOptions: { retryOnMount?: boolean } = {},
) {
  const shouldIncludeAccessStatus =
    includeAccessStatus || assetDependencyFilter !== AssetDependencyFilter.All;

  /*
   * First, get and cache all the dependencies for the asset (considering only
   * the access status parameter).
   *
   * We are separating this from the filtering step to allow for caching at the API-response level
   * This allows us to make two separate calls to useGetAssetDependencies (one
   * for open use dependencies created by the parent creator and one for
   * restricted dependencies created by other creators) without having to make
   * an additional API call.
   */
  const allDependenciesQuery = useQuery({
    queryKey: [`${KEY_PREFIX}getAssetDependencies_raw`, assetId, shouldIncludeAccessStatus],
    queryFn: async () => {
      const response = await assetPermissionsApiClient.getAssetDependencies(
        assetId,
        shouldIncludeAccessStatus,
      );
      return response.results;
    },
    enabled,
    ...mountOptions,
  });

  // Apply filtering to raw data
  const filteredDependencies = React.useMemo(() => {
    if (!allDependenciesQuery.data) {
      return undefined;
    }

    return getFilteredDependencies(
      allDependenciesQuery.data,
      assetDependencyFilter,
      shouldIncludeAccessStatus,
      parentCreator,
    );
  }, [allDependenciesQuery.data, assetDependencyFilter, shouldIncludeAccessStatus, parentCreator]);

  // Extract creator keys from filtered dependencies
  const creatorKeys: GetAssetDependenciesResultCreator[] = React.useMemo(() => {
    if (!filteredDependencies || !includeCreatorName) {
      return [];
    }

    return filteredDependencies
      .map((dependency) => dependency?.creator)
      .filter(
        (creator): creator is GetAssetDependenciesResultCreator =>
          creator?.id !== undefined && creator?.type !== undefined,
      );
  }, [filteredDependencies, includeCreatorName]);

  // Fetch creator names if needed
  const creatorInfoQuery = useFetchDependencyCreatorInfo(
    creatorKeys,
    includeCreatorName && allDependenciesQuery.isSuccess && creatorKeys.length > 0,
  );

  // Combine the data
  const extendedDependenciesData = React.useMemo<
    ExtendedGetAssetDependenciesResult[] | undefined
  >(() => {
    if (!filteredDependencies) {
      return undefined;
    }
    if (!includeCreatorName || !creatorInfoQuery.data) {
      return filteredDependencies;
    }

    return filteredDependencies.map((dependency) => {
      const creator = dependency?.creator;
      if (!creator?.id || !creator?.type) {
        return dependency;
      }

      return {
        ...dependency,
        creatorName: creatorInfoQuery.data.get(creator),
      };
    });
  }, [filteredDependencies, creatorInfoQuery.data, includeCreatorName]);

  return {
    data: extendedDependenciesData,
    error: allDependenciesQuery.error ?? creatorInfoQuery.error,
    isError: allDependenciesQuery.isError || (includeCreatorName && creatorInfoQuery.isError),
    isPending: allDependenciesQuery.isPending || (includeCreatorName && creatorInfoQuery.isPending),
    isSuccess:
      allDependenciesQuery.isSuccess && (!includeCreatorName || creatorInfoQuery.isSuccess),
  };
}

export function useGetAssetDependenciesCount(assetId: number, enabled: boolean) {
  return useQuery({
    queryKey: [`${KEY_PREFIX}getAssetDependenciesCount`, assetId],
    queryFn: async () => {
      const response = await assetPermissionsApiClient.getAssetDependencies(
        assetId,
        false, // includeAccessStatus
        true, // returnCountOnly
      );
      return response.dependenciesCount;
    },
    enabled,
  });
}

export function useGetAssetEligibilityStatus(assetId: number, assetType: Asset, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: getAssetEligibilityStatusKey(assetId),
    queryFn: async () => {
      if (!ASSET_TYPES_ENABLED_FOR_ELIGIBILITY_STATUS.includes(assetType)) {
        /*
         * Rather than each component having to first check if the asset type is eligible for eligibility status,
         * we can just return true here for all actions.
         *
         * This is safe because, even if these asset types change in the future,
         * each of these actions has a corresponding backend check. This
         * frontend check is simply used to block actions in the UI.
         */
        return {
          canDistributeOnStore: true,
          canShareWithCollaborators: true,
          canSetToOpenUse: true,
          isEligibilityPending: false,
        };
      }

      const eligibilityStatus = await assetPermissionsApiClient.getAssetEligibilityStatus(assetId);
      return {
        canDistributeOnStore:
          eligibilityStatus.canBeDistributedOnStore?.status === EligibilityStatus.Eligible,
        canShareWithCollaborators:
          eligibilityStatus.canBeShared?.status === EligibilityStatus.Eligible,
        canSetToOpenUse: eligibilityStatus.canBeSetToOpenUse?.status === EligibilityStatus.Eligible,
        isEligibilityPending:
          eligibilityStatus.metadataState === MetadataState.MissingMetadataRecord ||
          eligibilityStatus.metadataState === MetadataState.OutdatedMetadataRecord,
      };
    },
    refetchInterval: ({ state }) => {
      /*
       * When a new composite asset or composite asset version is created,
       * Content Platform's asset-metadata-service calculates whether the asset
       * can be distributed, shared, or made open use based on the status of its dependencies.
       * This process can take a few seconds.
       *
       * This polling is active until the asset-metadata-service has finished calculating the asset's eligibility.
       */
      const isPending = state.data?.isEligibilityPending;
      return isPending ? POLLING_INTERVAL_MS : false;
    },
  });
}

export function useGetAssetIsOpenUse(assetId: number, enabled: boolean, assetType?: Asset) {
  return useQuery({
    queryKey: getAssetOpenUseKey(assetId),
    queryFn: async () => {
      if (!assetType || NON_AAC_ASSET_TYPES.includes(assetType)) {
        return false;
      }

      const request: GetAssetAccessPropertiesRequest = { assetId };
      const permissions = await assetPermissionsApiClient.batchGetAssetAccessProperties([request]);
      const isOpenUse = permissions?.results?.[0]?.value?.isOpenUse ?? false;
      return isOpenUse;
    },
    enabled,
  });
}

export function useSetAssetOpenUse(assetId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [`${KEY_PREFIX}useSetAssetOpenUse`, assetId],
    // Will return whether the asset was successfully set to OpenUse
    mutationFn: async () => {
      // We should only be setting the asset itself to OpenUse, not any of its dependencies.
      const assetGrantRequest = {
        assetId,
        grantToDependencies: false,
      };
      // Since this call is made from the asset configuration page, the user should already have direct access to the asset.
      const enableDeepAccessCheck = false;

      const result = await assetPermissionsApiClient.batchGrantAssetPermissions(
        [assetGrantRequest],
        enableDeepAccessCheck,
        SubjectType.All,
        '',
        AssetGrantableAction.Use,
      );

      // The API will return a 200, even if the asset was not successfully set to OpenUse
      // Accordingly, the successAssetIds must be directly checked
      return result?.successAssetIds?.includes(assetId);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(getAssetOpenUseKey(assetId), data);
    },
    onError: () => {
      return false;
    },
  });
}

export function useGetUserAssetPrivacyDefault(
  userId: number,
  refetchOnWindowFocus = false,
  enabled = true,
) {
  return useQuery({
    queryKey: getUserCreatorSettingsKey(userId),
    queryFn: () => assetPermissionsApiClient.getUserPermissionSettings(userId),
    select: toAssetPrivacyLevel,
    enabled,
    refetchOnWindowFocus,
  });
}

export function useGetGroupAssetPrivacyDefault(
  groupId: number,
  refetchOnWindowFocus = false,
  enabled = true,
) {
  return useQuery({
    queryKey: getGroupCreatorSettingsKey(groupId),
    queryFn: () => assetPermissionsApiClient.getGroupPermissionSettings(groupId),
    select: toAssetPrivacyLevel,
    enabled,
    refetchOnWindowFocus,
  });
}

export function useGetUserAssetDraftStatusEnabled(userId: number, enabled = true) {
  return useQuery({
    queryKey: getUserCreatorSettingsKey(userId),
    queryFn: () => assetPermissionsApiClient.getUserPermissionSettings(userId),
    select: toAssetDraftStatusEnabled,
    enabled,
    refetchOnWindowFocus: false,
    refetchOnMount: DRAFT_STATUS_REFETCH_ON_MOUNT,
  });
}

export function useGetGroupAssetDraftStatusEnabled(groupId: number, enabled = true) {
  return useQuery({
    queryKey: getGroupCreatorSettingsKey(groupId),
    queryFn: () => assetPermissionsApiClient.getGroupPermissionSettings(groupId),
    select: toAssetDraftStatusEnabled,
    enabled,
    refetchOnWindowFocus: false,
    refetchOnMount: DRAFT_STATUS_REFETCH_ON_MOUNT,
  });
}

export type updateAssetPrivacyDefaultMutationVariables = {
  creatorId: number;
  isRestricted: boolean;
};

export function useUpdateUserAssetPrivacyDefault() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [`${KEY_PREFIX}updateUserAssetPrivacyDefault`],
    mutationFn: async (variables: updateAssetPrivacyDefaultMutationVariables) => {
      const { creatorId: userId, isRestricted } = variables;
      return assetPermissionsApiClient.updateUserPermissionSettings(userId, {
        createAssetsAsRestricted: isRestricted,
      });
    },
    onSuccess: (settings, variables) => {
      queryClient.setQueryData(getUserCreatorSettingsKey(variables.creatorId), settings);
    },
  });
}

export type updateAssetDraftStatusMutationVariables = {
  creatorId: number;
  isEnabled: boolean;
};

// Sends only createAssetsAsDraft; the API leaves the asset privacy setting unchanged.
export function useUpdateUserAssetDraftStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [`${KEY_PREFIX}updateUserAssetDraftStatus`],
    mutationFn: async (variables: updateAssetDraftStatusMutationVariables) =>
      assetPermissionsApiClient.updateUserPermissionSettings(variables.creatorId, {
        createAssetsAsDraft: variables.isEnabled,
      }),
    onSuccess: (settings, variables) => {
      queryClient.setQueryData(getUserCreatorSettingsKey(variables.creatorId), settings);
    },
  });
}

export type updateGroupCreatorSettingsMutationVariables = {
  groupId: number;
  isRestricted?: boolean;
  isDraftStatusEnabled?: boolean;
};

// Saves the group's asset privacy and asset draft status in one request, sending only the settings that are set, so
// the shared creator settings cache is updated once per save. Asset draft status requires asset privacy, and the API
// checks both together.
export function useUpdateGroupCreatorSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: [`${KEY_PREFIX}updateGroupCreatorSettings`],
    mutationFn: async ({
      groupId,
      isRestricted,
      isDraftStatusEnabled,
    }: updateGroupCreatorSettingsMutationVariables) =>
      assetPermissionsApiClient.updateGroupPermissionSettings(groupId, {
        ...(isRestricted !== undefined && { createAssetsAsRestricted: isRestricted }),
        ...(isDraftStatusEnabled !== undefined && { createAssetsAsDraft: isDraftStatusEnabled }),
      }),
    onSuccess: (settings, variables) => {
      queryClient.setQueryData(getGroupCreatorSettingsKey(variables.groupId), settings);
    },
  });
}
