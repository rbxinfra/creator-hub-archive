import { BaseAPI, JSONApiResponse } from '@rbx/clients-core';
import type { Violation } from '@rbx/moderation-portal';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type { Violation };

// NOTE: This is a bit of a hack mirroring the client in web-frontend for now.
// This should be replaced with a proper grasshopper client at some point.

class ModerationPortalClient extends BaseAPI {
  constructor() {
    super(createClientConfiguration('moderation-appeal-service', 'bedev2'));
  }

  getViolation(userId: string, violationId: string): Promise<Violation> {
    return this.request({
      path: `/v2/users/${encodeURIComponent(userId)}/violations/${encodeURIComponent(violationId)}`,
      schemaPath: '/v2/users/{user}/violations/{violation}',
      method: 'GET',
      headers: {},
    }).then((response) => new JSONApiResponse<Violation>(response).value());
  }
}

const moderationPortalClient = new ModerationPortalClient();

export default moderationPortalClient;
