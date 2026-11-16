import type {
  V1CatalogItemsDetailsPostRequest,
  RobloxWebWebAPIModelsApiArrayResponseRobloxCatalogApiCatalogSearchDetailedResponseItemV2,
  RobloxCatalogApiCatalogSearchDetailedResponseItem,
  RobloxCatalogApiMultigetItemDetailsRequestModel,
  RobloxCatalogApiCatalogSearchDetailedResponseItemCreatorTypeEnum,
  RobloxCatalogApiMultigetItemDetailsRequestItem,
  V1SearchItemsDetailsGetRequest,
  RobloxCatalogApiCatalogSearchPageResponseRobloxCatalogApiCatalogSearchDetailedResponseItem,
  V1SearchItemsGetRequest,
} from '@rbx/client-catalog/v1';
import {
  CatalogApi,
  RobloxCatalogApiCatalogSearchResponseItemItemTypeEnum,
  RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum,
  SearchApi,
} from '@rbx/client-catalog/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';
import { getBEDEV1ServiceBasePath } from './utils/getBasePaths';

type CatalogAssetDetailsResponseArray =
  RobloxWebWebAPIModelsApiArrayResponseRobloxCatalogApiCatalogSearchDetailedResponseItemV2;

export type CatalogAssetDetailsResponse = RobloxCatalogApiCatalogSearchDetailedResponseItem;
export type CreatorType = RobloxCatalogApiCatalogSearchDetailedResponseItemCreatorTypeEnum;

export type CatalogSearchItemIdsRequest = Required<
  Pick<
    V1SearchItemsGetRequest,
    'category' | 'creatorType' | 'creatorTargetId' | 'sortType' | 'includeNotForSale' | 'limit'
  >
> &
  Partial<Pick<V1SearchItemsGetRequest, 'subcategory' | 'cursor'>>;

export type CatalogSearchItemId = { id: number; isBundle: boolean };

export type CatalogSearchItemIdsResponse = {
  items: CatalogSearchItemId[];
  nextPageCursor?: string;
};

class CatalogClient {
  private catalogAPI: CatalogApi;

  private searchAPI: SearchApi;

  constructor() {
    const configuration = createClientConfiguration('catalog', 'bedev1');
    this.catalogAPI = new CatalogApi(configuration);
    this.searchAPI = new SearchApi(configuration);
  }

  getAssetDetails(assetId: number): Promise<CatalogAssetDetailsResponseArray> {
    const model: RobloxCatalogApiMultigetItemDetailsRequestModel = {
      items: [
        {
          itemType: RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum.NUMBER_1,
          id: assetId,
        },
      ],
    };
    const request: V1CatalogItemsDetailsPostRequest = {
      model,
    };
    return this.catalogAPI.v1CatalogItemsDetailsPost(request);
  }

  postAssetDetails(assetIds: number[]): Promise<CatalogAssetDetailsResponseArray> {
    const items = [] as RobloxCatalogApiMultigetItemDetailsRequestItem[];
    assetIds.forEach((item) => {
      items.push({
        id: item,
        itemType: RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum.NUMBER_1,
      });
    });
    const model: RobloxCatalogApiMultigetItemDetailsRequestModel = {
      items,
    };
    const request: V1CatalogItemsDetailsPostRequest = {
      model,
    };
    return this.catalogAPI.v1CatalogItemsDetailsPost(request);
  }

  postBundleDetails(assetIds: number[]): Promise<CatalogAssetDetailsResponseArray> {
    const items = [] as RobloxCatalogApiMultigetItemDetailsRequestItem[];
    assetIds.forEach((item) => {
      items.push({
        id: item,
        itemType: RobloxCatalogApiMultigetItemDetailsRequestItemItemTypeEnum.NUMBER_2,
      });
    });
    const model: RobloxCatalogApiMultigetItemDetailsRequestModel = {
      items,
    };
    const request: V1CatalogItemsDetailsPostRequest = {
      model,
    };
    return this.catalogAPI.v1CatalogItemsDetailsPost(request);
  }

  postItemDetails(
    catalogItems: RobloxCatalogApiMultigetItemDetailsRequestItem[],
  ): Promise<CatalogAssetDetailsResponseArray> {
    const items = [] as RobloxCatalogApiMultigetItemDetailsRequestItem[];
    catalogItems.forEach((item) => {
      items.push({
        id: item.id,
        itemType: item.itemType,
      });
    });
    const model: RobloxCatalogApiMultigetItemDetailsRequestModel = {
      items,
    };
    const request: V1CatalogItemsDetailsPostRequest = {
      model,
    };
    return this.catalogAPI.v1CatalogItemsDetailsPost(request);
  }

  getItems(
    request: V1SearchItemsDetailsGetRequest,
  ): Promise<RobloxCatalogApiCatalogSearchPageResponseRobloxCatalogApiCatalogSearchDetailedResponseItem> {
    return this.searchAPI.v1SearchItemsDetailsGet(request);
  }

  // Bypasses SearchApi.v1SearchItemsGet, which requires `subcategory`: Catalog only accepts an
  // unfiltered search with the subcategory omitted, and returns a 500 for All/All.
  async searchItemIds(request: CatalogSearchItemIdsRequest): Promise<CatalogSearchItemIdsResponse> {
    const query = new URLSearchParams({
      Category: String(request.category),
      CreatorType: String(request.creatorType),
      CreatorTargetId: String(request.creatorTargetId),
      SortType: String(request.sortType),
      IncludeNotForSale: String(request.includeNotForSale),
      limit: String(request.limit),
    });
    if (request.subcategory !== undefined) {
      query.set('Subcategory', String(request.subcategory));
    }
    if (request.cursor) {
      query.set('cursor', request.cursor);
    }
    const response = await fetch(
      `${getBEDEV1ServiceBasePath('catalog')}/v1/search/items?${query.toString()}`,
      { credentials: 'include' },
    );
    if (!response.ok) {
      throw new Error(`searchItemIds failed with status ${response.status}`);
    }
    // oxlint-disable-next-line no-unsafe-assignment -- response.json() returns Promise<any>
    const json: { data?: { id?: number; itemType?: unknown }[]; nextPageCursor?: string | null } =
      await response.json();
    return {
      items: (json.data ?? []).flatMap(({ id, itemType }) =>
        id
          ? [
              {
                id,
                // Catalog serializes itemType by name even though the contract types it as a number.
                isBundle:
                  itemType === 'Bundle' ||
                  itemType === RobloxCatalogApiCatalogSearchResponseItemItemTypeEnum.NUMBER_2,
              },
            ]
          : [],
      ),
      nextPageCursor: json.nextPageCursor ?? undefined,
    };
  }
}

const catalogClient = new CatalogClient();

export default catalogClient;
