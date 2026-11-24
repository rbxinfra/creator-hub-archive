import type {
  CloudListDataStoresRequest,
  CloudListOrderedDataStoreEntriesRequest,
  CreatorStoreProduct,
  Environment,
  ListDataStoresResponse,
  ListOrderedDataStoreEntriesResponse,
  ListUserRestrictionLogsResponse,
  ListUserRestrictionsResponse,
  UserRestriction,
  UserRestrictionGameJoinRestriction,
} from '@rbx/client-open-cloud/v2';
import { CloudApi } from '@rbx/client-open-cloud/v2';
import { createClientConfiguration } from './utils/createClientConfiguration';
import listAll from './utils/listAll';

export type {
  CreatorStoreProduct,
  Decimal,
  Environment,
  Money,
  UserRestriction,
  UserRestrictionLog,
} from '@rbx/client-open-cloud/v2';

const cloudApi = new CloudApi(createClientConfiguration('user', 'bedev2'));

export const cloudListOrderedDataStoreEntries = (
  params: CloudListOrderedDataStoreEntriesRequest,
): Promise<ListOrderedDataStoreEntriesResponse> =>
  cloudApi.cloudListOrderedDataStoreEntries(params);

export const cloudListDataStores = (
  params: CloudListDataStoresRequest,
): Promise<ListDataStoresResponse> => cloudApi.cloudListDataStores(params);

export const listEnvironments = (universeId: string, filter?: string): Promise<Environment[]> =>
  listAll({
    api: (pageToken) => cloudApi.cloudListEnvironments({ universeId, filter, pageToken }),
    getItems: (response) => response.environments ?? [],
    getPageToken: (response) => response.nextPageToken,
  });

export const getEnvironment = (universeId: string, environmentId: string): Promise<Environment> =>
  cloudApi.cloudGetEnvironment({ universeId, environmentId });

export const createEnvironment = (
  universeId: string,
  environment: Environment,
): Promise<Environment> => cloudApi.cloudCreateEnvironment({ universeId, environment });

export const updateEnvironment = (
  universeId: string,
  environmentId: string,
  environment: Environment,
): Promise<Environment> =>
  cloudApi.cloudUpdateEnvironment({ universeId, environmentId, environment });

export const archiveEnvironment = (
  universeId: string,
  environmentId: string,
): Promise<Environment> =>
  cloudApi.cloudArchiveEnvironment({ universeId, environmentId, body: {} });

export const listUserRestrictions = (
  universeId: string,
  maxPageSize: number,
  pageToken: string,
): Promise<ListUserRestrictionsResponse> =>
  // An empty token means the first page; don't send it as `pageToken=`.
  cloudApi.cloudListUserRestrictions({
    universeId,
    maxPageSize,
    pageToken: pageToken || undefined,
  });

export const getUserRestriction = (universeId: string, userId: string): Promise<UserRestriction> =>
  cloudApi.cloudGetUserRestrictionUsingUniverses({ universeId, userRestrictionId: userId });

export const updateUserRestriction = (
  universeId: string,
  userId: string,
  gameJoinRestriction: UserRestrictionGameJoinRestriction,
): Promise<UserRestriction> =>
  cloudApi.cloudUpdateUserRestrictionUsingUniverses({
    universeId,
    userRestrictionId: userId,
    userRestriction: { gameJoinRestriction },
  });

export const listUserRestrictionLogs = (
  universeId: string,
  filter: string,
  pageToken: string,
): Promise<ListUserRestrictionLogsResponse> =>
  cloudApi.cloudListUserRestrictionLogs({ universeId, filter, pageToken: pageToken || undefined });

export const getCreatorStoreProduct = (
  creatorStoreProductId: string,
): Promise<CreatorStoreProduct> => cloudApi.cloudGetCreatorStoreProduct({ creatorStoreProductId });

export const upsertCreatorStoreProduct = (
  creatorStoreProductId: string,
  creatorStoreProduct: CreatorStoreProduct,
): Promise<CreatorStoreProduct> =>
  cloudApi.cloudUpdateCreatorStoreProduct({
    creatorStoreProductId,
    creatorStoreProduct,
    allowMissing: true,
  });
