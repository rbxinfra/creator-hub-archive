import type {
  ApiResponse,
  ListViolationsRequest,
  ListViolationsResponse,
} from '@rbx/client-moderation-appeal-service/v1';
import { ViolationsApi } from '@rbx/client-moderation-appeal-service/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type { ListViolationsRequest };

class ModerationAppealServiceClient {
  private violationsApi;

  constructor() {
    // v1 is the only version with a list route.
    this.violationsApi = new ViolationsApi(
      createClientConfiguration('moderation-appeal-service', 'bedev2'),
    );
  }

  /**
   * Raw response so callers can read the JSON directly: the generated `ListViolationsResponse`
   * parser throws when the service omits empty repeated fields.
   */
  listViolationsRaw(request: ListViolationsRequest): Promise<ApiResponse<ListViolationsResponse>> {
    return this.violationsApi.listViolationsRaw(request);
  }
}

const moderationAppealServiceClient = new ModerationAppealServiceClient();
export default moderationAppealServiceClient;
