import { BaseAPI, JSONApiResponse } from '@rbx/clients-core';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';

const MOMENTS_LINK_TYPE = 6;
const MOMENTS_TARGET_ID_TYPE = 'feedItemId';
const SHARE_LINK_PATH = '/v2/get-or-create-static';

export type CreateMomentShareLinkRequest = {
  /** `ServerMomentCreation.feedItemId`. The link target. */
  feedItemId: string;
  /** `ServerMomentCreation.momentId`. Carried in `customData` when present. */
  momentId?: string;
};

type CreateMomentShareLinkResponse = {
  link?: unknown;
};

class MomentsShareLinkApi extends BaseAPI {
  async createStaticLink(request: CreateMomentShareLinkRequest): Promise<string> {
    if (request.feedItemId === '') {
      throw new Error('Moment feed item id is required before creating a share link');
    }

    const response = await this.request({
      method: 'POST',
      path: SHARE_LINK_PATH,
      schemaPath: SHARE_LINK_PATH,
      headers: { 'Content-Type': 'application/json' },
      // No link-preview fields: static links ignore them, and the backend composes the Moments
      // preview card from the post itself.
      body: {
        linkType: MOMENTS_LINK_TYPE,
        targetId: request.feedItemId,
        // `targetIdType: feedItemId` makes the backend resolve the link to `targetId`.
        customData: JSON.stringify({
          ...(request.momentId ? { momentId: request.momentId } : {}),
          targetIdType: MOMENTS_TARGET_ID_TYPE,
        }),
      },
    });
    const result = await new JSONApiResponse<CreateMomentShareLinkResponse>(response).value();

    if (typeof result.link !== 'string' || result.link.length === 0) {
      throw new Error('Moments share-link response did not contain a link');
    }

    let url: URL;
    try {
      url = new URL(result.link);
    } catch {
      throw new Error('Moments share-link response contained an invalid URL');
    }

    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('Moments share-link response contained an invalid URL');
    }

    return result.link;
  }
}

const momentsShareLinkApi = new MomentsShareLinkApi(
  createClientConfiguration('deeplinks', 'bedev2'),
);

export const createMomentShareLink = (request: CreateMomentShareLinkRequest): Promise<string> =>
  momentsShareLinkApi.createStaticLink(request);
