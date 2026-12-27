import type {
  RobloxGroupsApiGroupRoleDetailResponse,
  RobloxGroupsApiGroupSearchPageResponse,
  RobloxGroupsApiGroupDetailResponse,
  RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupRoleDetailResponse,
  RobloxGroupsApiGroupAllRolesResponse,
  RobloxGroupsApiGroupRoleResponse,
  RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupMembershipDetailResponse,
  V1GroupsGroupIdDescriptionPatchRequest,
  RobloxGroupsApiGroupDescriptionResponse,
  V1GroupsIconPatchRequest,
  V1GroupsGroupIdSocialLinksPostRequest,
  V1GroupsGroupIdSocialLinksSocialLinkIdPatchRequest,
  V1GroupsGroupIdSocialLinksGetRequest,
  V1GroupsGroupIdSocialLinksSocialLinkIdDeleteRequest,
  RobloxGroupsApiGetSocialLinkResponse,
  RobloxGroupsApiSocialLinkResponse,
  V1GroupsSearchGetLimitEnum,
  V1GroupsGroupIdNamePatchRequest,
  RobloxGroupsApiUpdateGroupNameResponse,
  V1GroupsGroupIdChangeOwnerPostRequest,
  V1GroupsGroupIdDeactivatePostRequest,
  RobloxGroupsApiDeactivationEligibilityResponse,
  RobloxWebResponsesGroupsGroupResponseV2,
  V1GroupsCreatePostRequest,
  V1GroupsGroupIdPayoutsGetRequest,
  RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupPayoutResponse,
  V1GroupsGroupIdPayoutsRecurringPostRequest,
  V1GroupsGroupIdPayoutsPostRequest,
  RobloxGroupsApiPayoutRequest,
  V1GroupsGroupIdPayoutRestrictionGetRequest,
  RobloxGroupsApiGroupPayoutRestrictionResponse,
  RobloxGroupsApiGroupAuditLogPageResponseRobloxGroupsApiModelsResponseGroupAuditLogResponseItem,
  V1GroupsGroupIdAuditLogGetRequest,
  RobloxGroupsApiModelsResponseGroupAuditLogResponseItem,
  RobloxGroupsApiGroupMembershipMetadataResponse,
  V1GroupsGroupIdMembershipGetRequest,
  RobloxGroupsApiGetGroupFeaturesResponse,
  RobloxGroupsApiGroupFeatureResponse,
  RobloxGroupsApiHasGroupFeaturesBlockedResponse,
  RobloxGroupsApiSetFeaturesRequestModel,
  RobloxGroupsApiSetFeaturesResponseModel,
  RobloxGroupsApiSetFeaturesRequestModelFeatures,
  RobloxGroupsApiGroupSettingsResponse,
} from '@rbx/client-groups/v1';
import {
  GroupSearchApi,
  GroupsApi,
  GroupFeaturesApi,
  RolesApi,
  MembershipApi,
  SocialLinksApi,
  RevenueApi,
  V1GroupsGroupIdAuditLogGetActionTypeEnum,
  V1GroupsGroupIdAuditLogGetLimitEnum,
  RobloxGroupsApiGroupFeatureResponseFeatureEnum,
  RobloxGroupsApiSetFeaturesRequestModelFeaturesPayoutsEnum,
} from '@rbx/client-groups/v1';
import type {
  RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupMembershipResponse,
  RobloxWebWebAPIModelsApiArrayResponseRobloxWebResponsesGroupsGroupResponseV2,
  RobloxWebWebAPIModelsApiPageResponseRobloxGroupsApiUserGroupRolesResponse,
  V2GroupsGroupIdUsersGetRequest,
} from '@rbx/client-groups/v2';
import {
  GroupsV2Api as GroupsApiV2,
  MembershipV2Api,
  V2UsersUserIdGroupsRolesGetDiscoveryTypeEnum,
} from '@rbx/client-groups/v2';
import type { RobloxWebWebAPIModelsApiArrayResponseRobloxWebResponsesThumbnailsThumbnailResponse } from '@rbx/client-thumbnails/v1';
import { BaseAPI } from '@rbx/clients-core';
import { createClientConfiguration } from './utils/createClientConfiguration';

const configuration = createClientConfiguration('groups', 'bedev1');

// AnnouncementsController is excluded from swagger generation via
// [ApiExplorerSettings(IgnoreApi = true)], so no generated client method exists.
class AnnouncementsApi extends BaseAPI {
  constructor() {
    super(configuration);
  }

  private isAnnouncementEntry(entry: unknown): entry is { id: string; name: string } {
    if (
      entry == null ||
      typeof entry !== 'object' ||
      Array.isArray(entry) ||
      !('id' in entry) ||
      !('name' in entry)
    ) {
      return false;
    }
    return (
      typeof entry.id === 'string' &&
      typeof entry.name === 'string' &&
      entry.id.length > 0 &&
      entry.name.length > 0
    );
  }

  async getAnnouncementNames(
    groupId: number,
    announcementIds: string[],
  ): Promise<Map<string, string>> {
    try {
      const response = await this.request({
        path: `/v1/groups/${groupId}/announcements`,
        method: 'GET',
        headers: {},
        query: { announcementIds },
        schemaPath: '/v1/groups/{groupId}/announcements',
      });
      const json: unknown = await response.json();
      if (
        json == null ||
        typeof json !== 'object' ||
        !('data' in json) ||
        !Array.isArray(json.data)
      ) {
        return new Map<string, string>();
      }
      const namesMap = new Map<string, string>();
      for (const entry of json.data as unknown[]) {
        if (this.isAnnouncementEntry(entry)) {
          namesMap.set(entry.id, entry.name);
        }
      }
      return namesMap;
    } catch {
      return new Map<string, string>();
    }
  }
}

const announcementsApi = new AnnouncementsApi();

export type GroupDeactivationEligibilityResponse =
  Required<RobloxGroupsApiDeactivationEligibilityResponse>;

const isGroupDeactivationEligibilityResponse = (
  value: unknown,
): value is GroupDeactivationEligibilityResponse => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  return (
    'isEligibleGroupFunds' in value &&
    typeof value.isEligibleGroupFunds === 'boolean' &&
    'isEligibleExtendedServices' in value &&
    typeof value.isEligibleExtendedServices === 'boolean' &&
    'isEligiblePaidAccessInLocalCurrency' in value &&
    typeof value.isEligiblePaidAccessInLocalCurrency === 'boolean' &&
    'isEligibleCommerceProducts' in value &&
    typeof value.isEligibleCommerceProducts === 'boolean'
  );
};

const groupSearchApi = new GroupSearchApi(configuration);
const groupApi = new GroupsApi(configuration);
const groupApiV2 = new GroupsApiV2(configuration);
const groupFeaturesApi = new GroupFeaturesApi(configuration);
const roleApi = new RolesApi(configuration);
const membershipApi = new MembershipApi(configuration);
const membershipV2Api = new MembershipV2Api(configuration);
const socialLinksApi = new SocialLinksApi(configuration);
const revenueApi = new RevenueApi(configuration);

export type GroupSearchResponse = RobloxGroupsApiGroupSearchPageResponse;
export type { RobloxGroupsApiGroupDetailResponse } from '@rbx/client-groups/v1';
export type GroupRoleDetailResponse = RobloxGroupsApiGroupRoleDetailResponse;
export type GroupRoleListRespoonse = RobloxGroupsApiGroupRoleResponse;

export type GroupsIconPatchRequest = V1GroupsIconPatchRequest;
export type GroupIconResponse =
  RobloxWebWebAPIModelsApiArrayResponseRobloxWebResponsesThumbnailsThumbnailResponse;

export type GroupUpdateNamePatchRequest = V1GroupsIconPatchRequest;
export type GroupNameResponse = RobloxGroupsApiGroupRoleResponse;

export type GroupDescriptionPatchRequest = V1GroupsGroupIdDescriptionPatchRequest;
export type GroupDescriptionResponse = RobloxGroupsApiGroupDescriptionResponse;

export type GroupSocialLinksGetRequest = V1GroupsGroupIdSocialLinksGetRequest;
export type GroupSocialLinksResponse = RobloxGroupsApiGetSocialLinkResponse;
export type GroupSocialLinkPostRequest = V1GroupsGroupIdSocialLinksPostRequest;
export type GroupSocialLink = RobloxGroupsApiSocialLinkResponse;
export type GroupSocialLinkPatchRequest = V1GroupsGroupIdSocialLinksSocialLinkIdPatchRequest;
export type GroupSocialLinkDeleteRequest = V1GroupsGroupIdSocialLinksSocialLinkIdDeleteRequest;

export type GroupPayoutResponse =
  RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupPayoutResponse;
export type GroupPayoutRestrictionResponse = RobloxGroupsApiGroupPayoutRestrictionResponse;

export type GroupAuditLogResponse =
  RobloxGroupsApiGroupAuditLogPageResponseRobloxGroupsApiModelsResponseGroupAuditLogResponseItem;
export type GroupAuditLogResponsePage = RobloxGroupsApiModelsResponseGroupAuditLogResponseItem[];
export type GroupAuditLogResponseItem = RobloxGroupsApiModelsResponseGroupAuditLogResponseItem;
export type GroupAuditLogActionTypes = V1GroupsGroupIdAuditLogGetActionTypeEnum;
export type GroupAuditLimit = V1GroupsGroupIdAuditLogGetLimitEnum;
export type GroupFeatureResponseItem = RobloxGroupsApiGroupFeatureResponse;
export type GetGroupFeaturesResponse = RobloxGroupsApiGetGroupFeaturesResponse;
export type GetGroupFeaturesStatusResponse = RobloxGroupsApiHasGroupFeaturesBlockedResponse;
export type SetGroupFeaturesRequest = RobloxGroupsApiSetFeaturesRequestModel;
export type SetGroupFeaturesResponse = RobloxGroupsApiSetFeaturesResponseModel;
export type SetGroupFeaturesRequestFeatures = RobloxGroupsApiSetFeaturesRequestModelFeatures;

export const SetGroupFeaturesEnum = {
  On: RobloxGroupsApiSetFeaturesRequestModelFeaturesPayoutsEnum.On,
  Blocked: RobloxGroupsApiSetFeaturesRequestModelFeaturesPayoutsEnum.Blocked,
};

export const GroupAuditLogActionTypeEnum = V1GroupsGroupIdAuditLogGetActionTypeEnum;
export const GroupAuditLimitEnum = V1GroupsGroupIdAuditLogGetLimitEnum;
export const GroupFeatureTypeEnum = RobloxGroupsApiGroupFeatureResponseFeatureEnum;

export interface GroupsClient {
  searchGroups(
    keyword: string,
    limit?: V1GroupsSearchGetLimitEnum,
    cursor?: string,
  ): Promise<RobloxGroupsApiGroupSearchPageResponse>;
  getGroupInfo(groupId: number): Promise<RobloxGroupsApiGroupDetailResponse>;
  getGroupIsDeactivated(groupId: number): Promise<boolean>;
  getGroupsInfo(
    groupIds: number[],
  ): Promise<RobloxWebWebAPIModelsApiArrayResponseRobloxWebResponsesGroupsGroupResponseV2>;
  getRolesInfo(
    roleId: number[],
  ): Promise<RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupRoleDetailResponse>;
  getGroupRolesSetsInfo(groupId: number): Promise<RobloxGroupsApiGroupAllRolesResponse>;
  getUsersGroupRoles(
    userId: number,
    options?: { includeLocked?: boolean },
  ): Promise<RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupMembershipDetailResponse>;
  getGroupUsersWithRoles(
    params: V2GroupsGroupIdUsersGetRequest,
  ): Promise<RobloxWebWebAPIModelsApiPageResponseRobloxGroupsApiUserGroupRolesResponse>;
  getUsersGroupRolesV2(
    userId: number,
    includeLocked: boolean,
    includeNotificationPreferences: boolean,
    discoveryType: V2UsersUserIdGroupsRolesGetDiscoveryTypeEnum,
  ): Promise<RobloxWebWebAPIModelsApiArrayResponseRobloxGroupsApiGroupMembershipResponse>;
  getGroupMembershipMetadata(
    request: V1GroupsGroupIdMembershipGetRequest,
  ): Promise<RobloxGroupsApiGroupMembershipMetadataResponse>;
  patchGroupIcon(request: V1GroupsIconPatchRequest): Promise<unknown>;
  patchGroupName(
    request: V1GroupsGroupIdNamePatchRequest,
  ): Promise<RobloxGroupsApiUpdateGroupNameResponse>;
  patchGroupDescription(
    request: V1GroupsGroupIdDescriptionPatchRequest,
  ): Promise<RobloxGroupsApiGroupDescriptionResponse>;
  createGroup(request: V1GroupsCreatePostRequest): Promise<RobloxWebResponsesGroupsGroupResponseV2>;
  postGroupOwner(request: V1GroupsGroupIdChangeOwnerPostRequest): Promise<unknown>;
  getGroupDeactivationEligibility(groupId: number): Promise<GroupDeactivationEligibilityResponse>;
  postGroupDeactivate(request: V1GroupsGroupIdDeactivatePostRequest): Promise<unknown>;
  getGroupSocialLinks(groupId: number): Promise<RobloxGroupsApiGetSocialLinkResponse>;
  patchGroupSocialLink(
    request: V1GroupsGroupIdSocialLinksSocialLinkIdPatchRequest,
  ): Promise<unknown>;
  postGroupSocialLink(
    request: V1GroupsGroupIdSocialLinksPostRequest,
  ): Promise<RobloxGroupsApiSocialLinkResponse>;
  deleteGroupSocialLink(
    request: V1GroupsGroupIdSocialLinksSocialLinkIdDeleteRequest,
  ): Promise<unknown>;
  getGroupPayouts(groupId: number): Promise<GroupPayoutResponse>;
  updateGroupRecurringPayouts(
    groupId: number,
    payoutsRequest: RobloxGroupsApiPayoutRequest,
  ): Promise<object>;
  updateGroupPayouts(
    groupId: number,
    payoutsRequest: RobloxGroupsApiPayoutRequest,
  ): Promise<object>;
  getGroupPayoutRestriction(groupId: number): Promise<GroupPayoutRestrictionResponse>;
  getGroupAuditLog(
    groupId: number,
    actionType?: GroupAuditLogActionTypes,
    userId?: number,
    limit?: GroupAuditLimit,
    cursor?: string,
  ): Promise<GroupAuditLogResponse>;
  getGroupFeatures(groupId: number): Promise<GetGroupFeaturesResponse>;
  getGroupFeaturesStatus(groupId: number): Promise<GetGroupFeaturesStatusResponse>;
  setGroupFeatures(
    groupId: number,
    request: SetGroupFeaturesRequest,
  ): Promise<SetGroupFeaturesResponse>;
  getGroupSettings(groupId: number): Promise<RobloxGroupsApiGroupSettingsResponse>;
  getAnnouncementNames(groupId: number, announcementIds: string[]): Promise<Map<string, string>>;
}

const groupsClient: GroupsClient = {
  searchGroups(keyword: string, limit?: V1GroupsSearchGetLimitEnum, cursor?: string) {
    const usersSearchRequest = {
      keyword,
      limit,
      cursor,
    };
    return groupSearchApi.v1GroupsSearchGet(usersSearchRequest);
  },
  getGroupInfo(groupId: number) {
    const usersGroupRequest = {
      groupId,
    };
    return groupApi.v1GroupsGroupIdGet(usersGroupRequest);
  },
  async getGroupIsDeactivated(groupId: number): Promise<boolean> {
    const group = await groupApi.v1GroupsGroupIdGet({ groupId });
    return Boolean(group.isDeactivated);
  },
  getGroupsInfo(groupIds: number[]) {
    // Groups V2 returns 400 when `groupIds` is empty / unparseable.
    if (groupIds.length === 0) {
      return Promise.resolve({ data: [] });
    }
    const getGroupsRequest = {
      groupIds,
    };
    return groupApiV2.v2GroupsGet(getGroupsRequest);
  },
  getRolesInfo(ids: number[]) {
    const roleRequest = {
      ids,
    };
    return roleApi.v1RolesGet(roleRequest);
  },
  getGroupRolesSetsInfo(groupId: number) {
    return membershipApi.v1GroupsGroupIdRolesGet({
      groupId,
    });
  },
  getUsersGroupRoles(userId: number, { includeLocked }: { includeLocked?: boolean } = {}) {
    return membershipApi.v1UsersUserIdGroupsRolesGet({
      userId,
      // Locked groups are left out unless asked for, and only for the signed-in user's own list.
      ...(includeLocked ? { includeLocked } : {}),
    });
  },
  getGroupUsersWithRoles(params: V2GroupsGroupIdUsersGetRequest) {
    return membershipV2Api.v2GroupsGroupIdUsersGet(params);
  },
  getUsersGroupRolesV2(
    userId: number,
    includeLocked = false,
    includeNotificationPreferences = false,
    discoveryType: V2UsersUserIdGroupsRolesGetDiscoveryTypeEnum = V2UsersUserIdGroupsRolesGetDiscoveryTypeEnum.NUMBER_0,
  ) {
    return groupApiV2.v2UsersUserIdGroupsRolesGet({
      userId,
      includeLocked,
      includeNotificationPreferences,
      discoveryType,
    });
  },
  getGroupMembershipMetadata(request: V1GroupsGroupIdMembershipGetRequest) {
    return membershipApi.v1GroupsGroupIdMembershipGet(request);
  },
  patchGroupIcon(request: V1GroupsIconPatchRequest) {
    return groupApi.v1GroupsIconPatch(request);
  },
  patchGroupName(request: V1GroupsGroupIdNamePatchRequest) {
    return groupApi.v1GroupsGroupIdNamePatch(request);
  },
  patchGroupDescription(request: V1GroupsGroupIdDescriptionPatchRequest) {
    return groupApi.v1GroupsGroupIdDescriptionPatch(request);
  },
  createGroup(request: V1GroupsCreatePostRequest) {
    return groupApi.v1GroupsCreatePost(request);
  },
  postGroupOwner(request: V1GroupsGroupIdChangeOwnerPostRequest) {
    return membershipApi.v1GroupsGroupIdChangeOwnerPost(request);
  },
  async getGroupDeactivationEligibility(
    groupId: number,
  ): Promise<GroupDeactivationEligibilityResponse> {
    const response = await membershipApi.v1GroupsGroupIdDeactivationEligibilityGet({ groupId });
    if (!isGroupDeactivationEligibilityResponse(response)) {
      throw new Error('Invalid deactivation eligibility response');
    }
    return response;
  },
  postGroupDeactivate(request: V1GroupsGroupIdDeactivatePostRequest) {
    return membershipApi.v1GroupsGroupIdDeactivatePost(request);
  },
  getGroupSocialLinks(groupId: number) {
    const socialLinksRequest = {
      groupId,
    };
    return socialLinksApi.v1GroupsGroupIdSocialLinksGet(socialLinksRequest);
  },
  patchGroupSocialLink(request: V1GroupsGroupIdSocialLinksSocialLinkIdPatchRequest) {
    return socialLinksApi.v1GroupsGroupIdSocialLinksSocialLinkIdPatch(request);
  },
  postGroupSocialLink(request: V1GroupsGroupIdSocialLinksPostRequest) {
    return socialLinksApi.v1GroupsGroupIdSocialLinksPost(request);
  },
  deleteGroupSocialLink(request: V1GroupsGroupIdSocialLinksSocialLinkIdDeleteRequest) {
    return socialLinksApi.v1GroupsGroupIdSocialLinksSocialLinkIdDelete(request);
  },
  getGroupPayouts(groupId: number) {
    const request: V1GroupsGroupIdPayoutsGetRequest = {
      groupId,
    };
    return revenueApi.v1GroupsGroupIdPayoutsGet(request);
  },
  updateGroupRecurringPayouts(groupId: number, payoutsRequest: RobloxGroupsApiPayoutRequest) {
    const request: V1GroupsGroupIdPayoutsRecurringPostRequest = {
      groupId,
      request: payoutsRequest,
    };
    return revenueApi.v1GroupsGroupIdPayoutsRecurringPost(request);
  },
  updateGroupPayouts(groupId: number, payoutsRequest: RobloxGroupsApiPayoutRequest) {
    const request: V1GroupsGroupIdPayoutsPostRequest = {
      groupId,
      request: payoutsRequest,
    };
    return revenueApi.v1GroupsGroupIdPayoutsPost(request);
  },
  getGroupPayoutRestriction(groupId: number) {
    const request: V1GroupsGroupIdPayoutRestrictionGetRequest = {
      groupId,
    };
    return revenueApi.v1GroupsGroupIdPayoutRestrictionGet(request);
  },
  getGroupAuditLog(
    groupId: number,
    actionType?: GroupAuditLogActionTypes,
    userId?: number,
    limit?: GroupAuditLimit,
    cursor?: string,
  ) {
    const request: V1GroupsGroupIdAuditLogGetRequest = {
      groupId,
      actionType,
      userId,
      limit,
      cursor,
    };
    return groupApi.v1GroupsGroupIdAuditLogGet(request);
  },
  getGroupFeatures(groupId: number) {
    return groupFeaturesApi.v1GroupsGroupIdFeaturesGet({
      groupId,
    });
  },
  getGroupFeaturesStatus(groupId: number) {
    return groupFeaturesApi.v1GroupsGroupIdFeaturesStatusGet({
      groupId,
    });
  },
  setGroupFeatures(groupId: number, request: RobloxGroupsApiSetFeaturesRequestModel) {
    return groupFeaturesApi.v1GroupsGroupIdFeaturesPatch({
      groupId,
      request,
    });
  },
  getGroupSettings(groupId: number) {
    return groupApi.v1GroupsGroupIdSettingsGet({ groupId });
  },
  getAnnouncementNames(groupId: number, announcementIds: string[]) {
    return announcementsApi.getAnnouncementNames(groupId, announcementIds);
  },
};

export default groupsClient;
