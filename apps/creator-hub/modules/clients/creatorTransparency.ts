import {
  type CreatorAcknowledgment,
  DefaultApi,
  type GetRestrictionResponse,
  type ListCreatorAcknowledgmentsResponse,
  type ListUniverseViolationsResponse,
  type Violation,
  ViolationFromJSON,
} from '@rbx/client-creator-transparency-service/v1';
import { BaseAPI, JSONApiResponse } from '@rbx/clients-core';
import { createClientConfiguration } from './utils/createClientConfiguration';

export type {
  CreatorAcknowledgment,
  GetRestrictionResponse,
  ListCreatorAcknowledgmentsResponse,
  Violation,
};

export type ViolationAppeal = {
  /** requested, denied, or accepted. */
  state: string;
  createdAt: Date;
  decidedAt?: Date;
  submitterUserId?: number;
  /** Only on the viewer's own appeals. */
  message?: string;
};

export type ViolationDetails = Violation & {
  appealBy?: Date;
  /** Whether the viewer can send an appeal now. */
  canAppeal: boolean;
  /** Newest first. */
  appeals: ViolationAppeal[];
  moderatorNote?: string;
};

type ViolationDetailsJSON = {
  appeal_by?: string;
  can_appeal: boolean;
  appeals: {
    state: string;
    created_at: string;
    decided_at?: string;
    submitter_user_id?: number;
    message?: string;
  }[];
  moderator_note?: string;
};

type CreatedAppealJSON = {
  state: string;
  created_at: string;
  message?: string;
};

class CreatorTransparencyClient extends BaseAPI {
  private api: DefaultApi;

  constructor() {
    const configuration = createClientConfiguration('creator-transparency-service', 'bedev2');

    super(configuration);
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

  async listUniverseViolations(
    universeId: number,
    initOverrides?: RequestInit,
  ): Promise<ListUniverseViolationsResponse> {
    return this.api.creatorTransparencyServiceListUniverseViolations({ universeId }, initOverrides);
  }

  // The generated client doesn't have this route yet.
  async getUniverseViolation(universeId: number, violationId: string): Promise<ViolationDetails> {
    const response = await this.request({
      path: `/v1/universes/${universeId}/violations/${encodeURIComponent(violationId)}`,
      schemaPath: '/v1/universes/{universe_id}/violations/{violation_id}',
      method: 'GET',
      headers: {},
    });
    return new JSONApiResponse(response, (json: ViolationDetailsJSON) => ({
      ...ViolationFromJSON(json),
      appealBy: json.appeal_by === undefined ? undefined : new Date(json.appeal_by),
      canAppeal: json.can_appeal,
      appeals: json.appeals.map((appeal) => ({
        state: appeal.state,
        createdAt: new Date(appeal.created_at),
        decidedAt: appeal.decided_at === undefined ? undefined : new Date(appeal.decided_at),
        submitterUserId: appeal.submitter_user_id,
        message: appeal.message,
      })),
      moderatorNote: json.moderator_note,
    })).value();
  }

  // The generated client doesn't have the appeals route yet.
  async createUniverseViolationAppeal(
    universeId: number,
    violationId: string,
    message: string,
  ): Promise<ViolationAppeal> {
    const response = await this.request({
      path: `/v1/universes/${universeId}/violations/${encodeURIComponent(violationId)}/appeals`,
      schemaPath: '/v1/universes/{universe_id}/violations/{violation_id}/appeals',
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { message },
    });
    return new JSONApiResponse(response, (json: CreatedAppealJSON) => ({
      state: json.state,
      createdAt: new Date(json.created_at),
      message: json.message,
    })).value();
  }
}

const creatorTransparencyClient = new CreatorTransparencyClient();
export default creatorTransparencyClient;
