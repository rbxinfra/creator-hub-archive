import {
  CreatorInventoryApi,
  SourceType as CreatorInventorySourceType,
} from '@rbx/client-creator-inventory-api/v1';
import type {
  CreatorInventoryItem,
  CreatorInventorySearchCreatorInventoryItemsRequest,
  SearchCreatorInventoryItemsFilter,
  Source as CreatorInventorySource,
} from '@rbx/client-creator-inventory-api/v1';
import type { Middleware } from '@rbx/clients-core';
import { createClientConfiguration } from './utils/createClientConfiguration';

export enum CreatorInventoryAssetType {
  Animation = 'Animation',
  Audio = 'Audio',
  Decal = 'Decal',
  Image = 'Image',
  Mesh = 'Mesh',
  MeshPart = 'MeshPart',
  Model = 'Model',
  Plugin = 'Plugin',
  TextDocument = 'TextDocument',
  Video = 'Video',
  Voice = 'Voice',
}

export { CreatorInventorySourceType };
export type { CreatorInventoryItem, CreatorInventorySource, SearchCreatorInventoryItemsFilter };

export enum CreatorInventoryScopeType {
  Group = 'groups',
  User = 'users',
}

export type CreatorInventoryScope = {
  type: CreatorInventoryScopeType;
  id: number;
};

// TODO: STM-9666 Use the generated client's orderBy once creator-inventory documents it.
/** AIP-132 ordering; ascending unless suffixed with ` desc`. */
export type CreatorInventoryOrderBy =
  | 'createTime'
  | 'createTime desc'
  | 'updateTime'
  | 'updateTime desc';

// TODO: STM-9665 Drop these options and the URL middleware below for the generated client's
// isArchived filter and orderBy once creator-inventory documents them.
/**
 * Search parameters served only by the new search index. The API leaves them out of its published
 * OpenAPI doc until that index serves every scope, so the generated client cannot send them yet.
 */
export type CreatorInventorySearchOptions = {
  isArchived?: boolean;
  orderBy?: CreatorInventoryOrderBy;
};

const FILTER_QUERY_PARAM_PREFIX = 'filter=';

export const addCreatorInventorySearchOptions = (
  url: string,
  { isArchived, orderBy }: CreatorInventorySearchOptions,
): string => {
  if (isArchived == null && orderBy == null) {
    return url;
  }

  const queryStart = url.indexOf('?');
  const path = queryStart === -1 ? url : url.slice(0, queryStart);
  const params = queryStart === -1 ? [] : url.slice(queryStart + 1).split('&');
  const nextParams = params.map((param) =>
    isArchived != null && param.startsWith(FILTER_QUERY_PARAM_PREFIX)
      ? `${param}${encodeURIComponent(`;isArchived=${isArchived}`)}`
      : param,
  );
  if (orderBy != null) {
    nextParams.push(`orderBy=${encodeURIComponent(orderBy)}`);
  }
  return `${path}?${nextParams.join('&')}`;
};

const createSearchOptionsMiddleware =
  (options: CreatorInventorySearchOptions): NonNullable<Middleware['pre']> =>
  async ({ url, init }) => ({ url: addCreatorInventorySearchOptions(url, options), init });

const creatorInventoryClient = new CreatorInventoryApi(
  createClientConfiguration('creator-inventory-api', 'bedev2'),
);

export const searchCreatorInventoryItems = (
  request: CreatorInventorySearchCreatorInventoryItemsRequest,
  options: CreatorInventorySearchOptions,
  init?: RequestInit,
) => {
  const client =
    options.isArchived == null && options.orderBy == null
      ? creatorInventoryClient
      : creatorInventoryClient.withPreMiddleware(createSearchOptionsMiddleware(options));
  return client.creatorInventorySearchCreatorInventoryItems(request, init);
};

export default creatorInventoryClient;
