import type { RobloxApiDevelopAssetModel } from '@rbx/client-develop/v1';
import { RobloxApiDevelopAssetCreatorTypeEnum } from '@rbx/client-develop/v1';
import developClient from '@modules/clients/develop';
import groupsClient from '@modules/clients/groups';
import usersClient from '@modules/clients/users';
import unifiedLoggerClient from '@modules/eventStream/unifiedLoggerClient';
import type Asset from '@modules/miscellaneous/common/enums/Asset';
import type { TAssetDetails } from './types';
import { PrivateAssetTypes } from './types';

export const ASSET_HEADER = 'Label.Asset';
export const OWNER_HEADER = 'Label.Owner';
export const ID_HEADER = 'Label.Id';
export const ASSET_TYPE_HEADER = 'Label.AssetType';
export const MAX_PAGE_SIZE = 50;

const AssetPermissionsSurface = 'assetPermissions.getAssetDetails';
const UnsupportedCreatorTypeEventName = 'unsupportedCreatorType';

const userNameCache: { [id: number]: string } = {};
const groupNameCache: { [id: number]: string } = {};
const experienceNameCache: { [id: number]: string } = {};

const toPrivateAssetType = (
  assetType: string | undefined,
  allowedAssetTypes: ReadonlySet<Asset>,
): Asset | undefined =>
  [...allowedAssetTypes].find((privateAssetType) => privateAssetType === assetType);

const cacheNames = (
  cache: { [id: number]: string },
  entries: { id?: number; name?: string | null }[] | undefined,
) => {
  entries?.forEach(({ id, name }) => {
    if (id && name) {
      cache[id] = name;
    }
  });
};

const populateCreatorNames = async (results: RobloxApiDevelopAssetModel[]) => {
  const usersList = new Set<number>();
  const groupsList = new Set<number>();
  const experiencesList = new Set<number>();
  results.forEach(({ creator }) => {
    const creatorId = creator?.targetId;
    if (!creatorId) {
      return;
    }
    if (creator.type === RobloxApiDevelopAssetCreatorTypeEnum.User) {
      if (!userNameCache[creatorId]) {
        usersList.add(creatorId);
      }
    } else if (creator.type === RobloxApiDevelopAssetCreatorTypeEnum.Group) {
      if (!groupNameCache[creatorId]) {
        groupsList.add(creatorId);
      }
    } else if (
      creator.type === RobloxApiDevelopAssetCreatorTypeEnum.Experience &&
      !experienceNameCache[creatorId]
    ) {
      experiencesList.add(creatorId);
    }
  });

  // Each lookup is independent: a failure in one must not blank owner names for the others.
  // Failed lookups fall back to an empty name, which renders as "Private".
  await Promise.allSettled([
    (async () => {
      if (usersList.size > 0) {
        const response = await usersClient.getUsersByIds([...usersList]);
        cacheNames(userNameCache, response.data);
      }
    })(),
    (async () => {
      if (groupsList.size > 0) {
        const response = await groupsClient.getGroupsInfo([...groupsList]);
        cacheNames(groupNameCache, response.data);
      }
    })(),
    (async () => {
      if (experiencesList.size > 0) {
        const response = await developClient.getUniversesDetails([...experiencesList]);
        cacheNames(experienceNameCache, response.data);
      }
    })(),
  ]);
};

const getAssetDetails = async (
  assetIds: number[],
  allowedAssetTypes: ReadonlySet<Asset> = PrivateAssetTypes,
): Promise<[Map<number, TAssetDetails>, Set<number>, Map<number, TAssetDetails>]> => {
  const resultMap = new Map<number, TAssetDetails>();
  const missingAssetDetailsMap = new Map<number, TAssetDetails>();

  const response = await developClient.getAssetDetails(assetIds);
  const data = response.data ?? [];
  await populateCreatorNames(data);

  const invalidAssetTypeIdsSet = new Set<number>();
  data.forEach((result) => {
    const assetId = result.id;
    if (assetId === undefined) {
      return;
    }
    const assetType = toPrivateAssetType(result.type, allowedAssetTypes);
    if (!assetType) {
      invalidAssetTypeIdsSet.add(assetId);
      return;
    }

    let creatorName = '';
    const creatorId = result.creator?.targetId;
    const creatorType = result.creator?.type;
    if (creatorType === RobloxApiDevelopAssetCreatorTypeEnum.User) {
      creatorName = (creatorId && userNameCache[creatorId]) || '';
    } else if (creatorType === RobloxApiDevelopAssetCreatorTypeEnum.Group) {
      creatorName = (creatorId && groupNameCache[creatorId]) || '';
    } else if (creatorType === RobloxApiDevelopAssetCreatorTypeEnum.Experience) {
      // Experience creators use the universe ID as targetId.
      creatorName = (creatorId && experienceNameCache[creatorId]) || '';
    } else if (creatorType !== undefined) {
      unifiedLoggerClient.logErrorEvent({
        eventName: UnsupportedCreatorTypeEventName,
        parameters: {
          assetId: String(assetId),
          creatorId: String(creatorId),
          creatorType: String(creatorType),
          surface: AssetPermissionsSurface,
        },
      });
    }
    resultMap.set(assetId, {
      assetId,
      name: result.name ?? '',
      assetType,
      creatorName,
    });
  });

  // Missing asset details.
  assetIds.forEach((id) => {
    if (!resultMap.has(id) && !invalidAssetTypeIdsSet.has(id)) {
      missingAssetDetailsMap.set(id, {
        assetId: id,
        name: '',
        assetType: null,
        creatorName: '',
      });
    }
  });

  return [resultMap, invalidAssetTypeIdsSet, missingAssetDetailsMap];
};

export default getAssetDetails;
