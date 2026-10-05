import {
  type CreatorAcknowledgment,
  DefaultApi,
  type GetRestrictionResponse,
  type ListCreatorAcknowledgmentsResponse,
} from '@rbx/client-creator-transparency-service/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type { CreatorAcknowledgment, GetRestrictionResponse, ListCreatorAcknowledgmentsResponse };

class CreatorTransparencyClient {
  private api: DefaultApi;

  constructor() {
    const configuration = createClientConfiguration('creator-transparency-service', 'bedev2');

    this.api = new DefaultApi(configuration);
  }

  async getRestriction(
    contentId: string,
    contentType: string,
    initOverrides?: RequestInit,
  ): Promise<GetRestrictionResponse> {
    return this.api.creatorTransparencyServiceGetRestriction(
      { contentId, contentType },
      initOverrides,
    );
  }

  async listCreatorAcknowledgments(
    cursor?: string,
    limit?: number,
    initOverrides?: RequestInit,
  ): Promise<ListCreatorAcknowledgmentsResponse> {
    return this.api.creatorTransparencyServiceListCreatorAcknowledgments(
      { cursor, limit },
      initOverrides,
    );
  }

  async listUniverseCreatorAcknowledgments(
    universeId: number,
    cursor?: string,
    limit?: number,
    initOverrides?: RequestInit,
  ): Promise<ListCreatorAcknowledgmentsResponse> {
    return this.api.creatorTransparencyServiceListUniverseCreatorAcknowledgments(
      { universeId, cursor, limit },
      initOverrides,
    );
  }
}

const creatorTransparencyClient = new CreatorTransparencyClient();
export default creatorTransparencyClient;
