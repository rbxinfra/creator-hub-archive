import type {
  ErrorResponse,
  GetLookDetailResponseV2,
  GetLooksByCuratorResponse,
  LookDeleteAvatarRequest,
  LookGetLooksByCuratorAndTypeRequest,
  LookGetLooksByGroupCuratorAndTypeRequest,
  LookType,
} from '@rbx/client-look-api/v1';
import { instanceOfErrorResponse, LookApi } from '@rbx/client-look-api/v1';
import { BaseAPI } from '@rbx/clients-core';
import { createClientConfiguration } from './utils/createClientConfiguration';
import getResponseFromError from './utils/getResponseFromError';

export type {
  ModerationStatus as LookModerationStatus,
  DisplayProperties as LookDisplayProperties,
  LookType,
  PagedLookItem,
} from '@rbx/client-look-api/v1';

export const LookApiErrorCode = {
  ModeratedText: 8,
} as const;

function isLookApiErrorResponse(body: unknown): body is ErrorResponse {
  return typeof body === 'object' && body !== null && instanceOfErrorResponse(body);
}

// look-api errors are `{ errorCode, errorDescription }`, which `tryParseResponseError` can't read.
export async function tryParseLookApiErrorCode(error: unknown): Promise<number | undefined> {
  const response = getResponseFromError(error);
  if (!response) {
    return undefined;
  }

  try {
    const body: unknown = await response.clone().json();
    return isLookApiErrorResponse(body) ? (body.errorCode ?? undefined) : undefined;
  } catch {
    return undefined;
  }
}

class LookClient extends BaseAPI {
  private looksV1Api: LookApi;

  constructor() {
    const configuration = createClientConfiguration('look-api', 'bedev2');

    super(configuration);
    this.looksV1Api = new LookApi(configuration);
  }

  getLookDetail(lookId: string): Promise<GetLookDetailResponseV2> {
    // Workaround for OpenAPI generator bug where path template {LookId} doesn't match parameter name lookId.
    // The generator fails to substitute the path parameter, so we manually construct the path using BaseAPI.
    return this.request({
      path: `/v2/looks/${lookId}`,
      schemaPath: '/v2/looks/{LookId}',
      method: 'GET',
      headers: {},
      // oxlint-disable-next-line no-unsafe-type-assertion -- response.json() returns Promise<any>
    }).then((response) => response.json() as Promise<GetLookDetailResponseV2>);
  }

  getLooksByCuratorAndType(
    curatorUserId: string,
    lookType: LookType,
    limit?: number,
    cursor?: string,
    isPrevious?: boolean,
  ): Promise<GetLooksByCuratorResponse> {
    const request: LookGetLooksByCuratorAndTypeRequest = {
      curatorUserIdString: curatorUserId,
      lookType,
      limit,
      cursor,
      isPrevious,
    };
    return this.looksV1Api.lookGetLooksByCuratorAndType(request);
  }

  getLooksByGroupAndType(
    curatorGroupId: string,
    lookType: LookType,
    limit?: number,
    cursor?: string,
    isPrevious?: boolean,
  ): Promise<GetLooksByCuratorResponse> {
    const request: LookGetLooksByGroupCuratorAndTypeRequest = {
      curatorGroupIdString: curatorGroupId,
      lookType,
      limit,
      cursor,
      isPrevious,
    };
    return this.looksV1Api.lookGetLooksByGroupCuratorAndType(request);
  }

  deleteLook(lookId: string): Promise<void> {
    const request: LookDeleteAvatarRequest = {
      lookId,
    };
    return this.looksV1Api.lookDeleteAvatar(request);
  }

  updateLook(lookId: string, name?: string, description?: string): Promise<void> {
    return this.looksV1Api.lookUpdateLook({
      lookId,
      lookUpdateLookRequest: { name, description },
    });
  }
}

const lookClient = new LookClient();

export default lookClient;
