import type {
  DeveloperProductsApiListDeveloperProductsCursoredRequest,
  ListDeveloperProductsResponse,
  ErrorResponse,
  BulkUpdateDeveloperProductsRequest,
  DeveloperProductsApiBulkUpdateDeveloperProductsRequest,
  DeveloperProductsApiSetGiftingTradingStatusRequest,
  DeveloperProductsGetDeveloperProductConfigV2Request,
  DeveloperProductsCreateDeveloperProductV2Request,
  DeveloperProductConfigV2,
  DeveloperProductsUpdateDeveloperProductV2Request,
  DeveloperProductsBatchGetDeveloperProductConfigsRequest,
  DeveloperProductsListDeveloperProductConfigsByUniverseV2Request,
  DeveloperProductDetailsResponse,
  ListDeveloperProductConfigsV2Response,
  BatchGetDeveloperProductConfigsResponse,
} from '@rbx/client-developer-products-api/v1';
import {
  DeveloperProductsApiApi,
  ErrorCode,
  DeveloperProductsApi,
} from '@rbx/client-developer-products-api/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type {
  ErrorResponse,
  DeveloperProductDetailsResponse,
  DeveloperProductConfigV2,
  ListDeveloperProductConfigsV2Response,
  BatchGetDeveloperProductConfigsResponse,
};

export { ErrorCode as DeveloperProductsErrorCodes };

class DeveloperProductsApiClient {
  private developerProductsApi;

  private developerProductsV2Api;

  constructor() {
    const configuration = createClientConfiguration('developer-products', 'bedev2');
    this.developerProductsApi = new DeveloperProductsApiApi(configuration);
    this.developerProductsV2Api = new DeveloperProductsApi(configuration);
  }

  listDeveloperProducts(
    request: DeveloperProductsApiListDeveloperProductsCursoredRequest,
    options: RequestInit = {},
  ): Promise<ListDeveloperProductsResponse> {
    return this.developerProductsApi.developerProductsApiListDeveloperProductsCursored(
      request,
      options,
    );
  }

  getDeveloperProductDetails(productId: number, options: RequestInit = {}) {
    return this.developerProductsApi.developerProductsApiGetDeveloperProductDetails(
      { productId },
      options,
    );
  }

  createDeveloperProduct(
    request: DeveloperProductsCreateDeveloperProductV2Request,
    options: RequestInit = {},
  ) {
    return this.developerProductsV2Api.developerProductsCreateDeveloperProductV2(request, options);
  }

  updateDeveloperProduct(
    request: DeveloperProductsUpdateDeveloperProductV2Request,
    options: RequestInit = {},
  ) {
    return this.developerProductsV2Api.developerProductsUpdateDeveloperProductV2(request, options);
  }

  batchUpdateDeveloperProducts(
    request: { universeId: number; body: BulkUpdateDeveloperProductsRequest },
    options: RequestInit = {},
  ) {
    return this.developerProductsApi.developerProductsApiBulkUpdateDeveloperProducts(
      {
        universeId: request.universeId,
        bulkUpdateDeveloperProductsRequest: request.body,
      } satisfies DeveloperProductsApiBulkUpdateDeveloperProductsRequest,
      options,
    );
  }

  getGiftingTradingStatus(universeId: number, options: RequestInit = {}) {
    return this.developerProductsApi.developerProductsApiGetGiftingTradingStatus(
      { universeId },
      options,
    );
  }

  setGiftingTradingStatus(
    request: { universeId: number; hasGiftingTrading: boolean },
    options: RequestInit = {},
  ) {
    return this.developerProductsApi.developerProductsApiSetGiftingTradingStatus(
      {
        universeId: request.universeId,
        setGiftingTradingStatusRequest: {
          hasGiftingTrading: request.hasGiftingTrading,
        },
      } satisfies DeveloperProductsApiSetGiftingTradingStatusRequest,
      options,
    );
  }

  getDeveloperProductConfig(
    request: DeveloperProductsGetDeveloperProductConfigV2Request,
    options: RequestInit = {},
  ) {
    return this.developerProductsV2Api.developerProductsGetDeveloperProductConfigV2(
      request,
      options,
    );
  }

  batchGetDeveloperProductConfigs(
    request: { universeId: number; productIds: number[] },
    options: RequestInit = {},
  ) {
    return this.developerProductsV2Api.developerProductsBatchGetDeveloperProductConfigs(
      {
        universeId: request.universeId,
        batchGetDeveloperProductConfigsRequest: {
          productIds: request.productIds,
        },
      } satisfies DeveloperProductsBatchGetDeveloperProductConfigsRequest,
      options,
    );
  }

  listDeveloperProductConfigsByUniverse(
    request: DeveloperProductsListDeveloperProductConfigsByUniverseV2Request,
    options: RequestInit = {},
  ) {
    return this.developerProductsV2Api.developerProductsListDeveloperProductConfigsByUniverseV2(
      request,
      options,
    );
  }
}

const developerProductsClient = new DeveloperProductsApiClient();
export default developerProductsClient;
