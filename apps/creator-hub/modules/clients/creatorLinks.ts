import type { AffiliateLink, ListLinksResponse } from '@rbx/client-creator-links-service/v1';
import { CreatorLinksApi, ErrorResponseErrorCodeEnum } from '@rbx/client-creator-links-service/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';
import getResponseFromError from './utils/getResponseFromError';

export type {
  AffiliateLink as CreatorLink,
  ListLinksResponse as ListCreatorLinksResponse,
} from '@rbx/client-creator-links-service/v1';

/** The `errorCode` on a failed creator-links-service response. */
export const CreatorLinkErrorCode = ErrorResponseErrorCodeEnum;
export type CreatorLinkErrorCode = ErrorResponseErrorCodeEnum;

const isCreatorLinkErrorCode = (value: unknown): value is CreatorLinkErrorCode =>
  typeof value === 'string' && Object.values<string>(CreatorLinkErrorCode).includes(value);

/** Reads the error code from a thrown client error; undefined when the body has no known code. */
export const readCreatorLinkErrorCode = async (
  error: unknown,
): Promise<CreatorLinkErrorCode | undefined> => {
  try {
    const body: unknown = await getResponseFromError(error)?.clone().json();
    if (typeof body === 'object' && body !== null && 'errorCode' in body) {
      return isCreatorLinkErrorCode(body.errorCode) ? body.errorCode : undefined;
    }
    return undefined;
  } catch {
    return undefined;
  }
};

/** What a creator link points at. */
export type CreatorLinkTargetType = 'asset' | 'bundle' | 'look';

/** Lifecycle status of a creator link. */
export type CreatorLinkStatus = 'active' | 'inactive';

/** Owner of a creator link; omit both to use the signed-in user. */
export type CreatorLinkOwner = { ownerUserId?: number; ownerGroupId?: number };

/** The item a creator link points at. */
export type CreatorLinkTarget = { targetId: string; targetType: CreatorLinkTargetType };

export type CreateCreatorLinkParams = CreatorLinkOwner &
  CreatorLinkTarget & {
    linkName?: string;
  };

export type ListCreatorLinksParams = CreatorLinkOwner & {
  targetId?: string;
  targetType?: CreatorLinkTargetType;
  /** Omit to list links in any status. */
  status?: CreatorLinkStatus;
  pageSize?: number;
  pageToken?: string;
};

/** Creator share links for Marketplace items (creator-links-service). */
export class CreatorLinksClient {
  private creatorLinksApi: CreatorLinksApi;

  constructor() {
    this.creatorLinksApi = new CreatorLinksApi(
      createClientConfiguration('creator-links', 'bedev2'),
    );
  }

  createLink(params: CreateCreatorLinkParams): Promise<AffiliateLink> {
    return this.creatorLinksApi.creatorLinksCreateLink({ creatorLinksCreateLinkRequest: params });
  }

  listLinks(params: ListCreatorLinksParams = {}): Promise<ListLinksResponse> {
    return this.creatorLinksApi.creatorLinksListLinks(params);
  }

  getLink(linkId: string): Promise<AffiliateLink> {
    return this.creatorLinksApi.creatorLinksGetLink({ linkId });
  }

  /** Deactivates the link; succeeds for links that are already inactive or missing. */
  deleteLink(linkId: string): Promise<void> {
    return this.creatorLinksApi.creatorLinksDeleteLink({ linkId });
  }
}

const creatorLinksClient = new CreatorLinksClient();

export default creatorLinksClient;
