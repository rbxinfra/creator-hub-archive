import type {
  GetUniversePresetStateResponse,
  PresetCategoryInput,
  PublishPresetVersionResponse,
  RevertToDefaultsResponse,
  UpsertPresetDraftResponse,
} from '@rbx/client-preset-chat/v1';
import { V2CreatorApi } from '@rbx/client-preset-chat/v1';
import { createClientConfiguration } from './utils/createClientConfiguration';
import getResponseFromError from './utils/getResponseFromError';

export type {
  GetUniversePresetStateResponse,
  PublishPresetVersionResponse,
  RevertToDefaultsResponse,
  UpsertPresetDraftResponse,
};

export class PresetChatApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    Object.setPrototypeOf(this, PresetChatApiError.prototype);
    this.name = 'PresetChatApiError';
    this.status = status;
  }
}

export class PresetChatApiClient {
  private api: V2CreatorApi;

  constructor() {
    const configuration = createClientConfiguration('preset-chat', 'bedev2');
    this.api = new V2CreatorApi(configuration);
  }

  async getUniversePresetState(
    universeId: number,
    options?: { signal?: AbortSignal },
  ): Promise<GetUniversePresetStateResponse> {
    try {
      return await this.api.v2CreatorGetUniversePresetState(
        { universeId },
        options?.signal ? { signal: options.signal } : undefined,
      );
    } catch (error) {
      const response = getResponseFromError(error);
      if (response) {
        throw new PresetChatApiError(
          `Failed to fetch preset chat state: ${response.status}`,
          response.status,
        );
      }
      throw error;
    }
  }

  async publishPresetVersion(
    universeId: number,
    options?: { signal?: AbortSignal },
  ): Promise<PublishPresetVersionResponse> {
    try {
      return await this.api.v2CreatorPublishPresetVersion(
        { universeId },
        options?.signal ? { signal: options.signal } : undefined,
      );
    } catch (error) {
      const response = getResponseFromError(error);
      if (response) {
        throw new PresetChatApiError(
          response.status === 429
            ? 'Publish limit reached — 3 publishes per 24 hours.'
            : `Publish failed: ${response.status}`,
          response.status,
        );
      }
      throw error;
    }
  }

  // TODO: Once BE adds `required` to UpsertPresetDraftResponse fields (status, presetValidationErrors, errorCode), consuming validation errors won't need null checks.
  async upsertPresetDraft(
    universeId: number,
    categories: PresetCategoryInput[],
    options?: { signal?: AbortSignal },
  ): Promise<UpsertPresetDraftResponse> {
    try {
      return await this.api.v2CreatorUpsertPresetDraft(
        {
          universeId,
          v2CreatorUpsertPresetDraftRequest: { universeId, categories },
        },
        options?.signal ? { signal: options.signal } : undefined,
      );
    } catch (error) {
      const response = getResponseFromError(error);
      if (response) {
        throw new PresetChatApiError(`Failed to save draft: ${response.status}`, response.status);
      }
      throw error;
    }
  }

  async revertToDefaults(
    universeId: number,
    options?: { signal?: AbortSignal },
  ): Promise<RevertToDefaultsResponse> {
    try {
      return await this.api.v2CreatorRevertToDefaults(
        { universeId },
        options?.signal ? { signal: options.signal } : undefined,
      );
    } catch (error) {
      const response = getResponseFromError(error);
      if (response) {
        throw new PresetChatApiError(
          `Failed to revert to defaults: ${response.status}`,
          response.status,
        );
      }
      throw error;
    }
  }
}

const presetChatApiClient = new PresetChatApiClient();
export default presetChatApiClient;
