import { GameServerLogFromJSON } from '@rbx/client-server-management-service/v1';
import type { HTTPQuery } from '@rbx/clients-core';
import { BaseAPI, JSONApiResponse } from '@rbx/clients-core';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';
import type {
  ComputeFunctionInvocation,
  ListComputeFunctionInvocationLogsParams,
  ListComputeFunctionInvocationLogsResponse,
  ListComputeFunctionInvocationsParams,
  ListComputeFunctionInvocationsResponse,
} from '../types/ComputeFunctionInvocation';

type InvocationJSON = {
  jobId: string;
  invocationId: string;
  assetId: number;
  assetVersion: number;
  startTime: string;
  endTime: string;
  logCount: number;
  warningCount: number;
  errorCount: number;
};

type ListInvocationsJSON = {
  computeFunctionInvocations?: InvocationJSON[] | null;
  nextPageToken?: string | null;
};

type ListInvocationLogsJSON = {
  // Same JSON as the game server logs response, so it's parsed with the generated model.
  computeFunctionLogs?: unknown[] | null;
  nextPageToken?: string | null;
};

const InvocationsSchemaPath = '/v1/universes/{universeId}/compute-functions/{assetId}/invocations';
const InvocationLogsSchemaPath = `${InvocationsSchemaPath}/{jobId}/logs`;

const toQuery = ({
  maxPageSize,
  pageToken,
  orderBy,
  filter,
}: ListComputeFunctionInvocationsParams): HTTPQuery => {
  const query: HTTPQuery = {};
  if (maxPageSize !== undefined) {
    query.maxPageSize = maxPageSize;
  }
  if (pageToken) {
    query.pageToken = pageToken;
  }
  if (orderBy) {
    query.orderBy = orderBy;
  }
  if (filter) {
    query.filter = filter;
  }
  return query;
};

const toInvocation = (json: InvocationJSON): ComputeFunctionInvocation => ({
  jobId: json.jobId,
  invocationId: json.invocationId,
  assetId: json.assetId,
  assetVersion: json.assetVersion,
  startTime: new Date(json.startTime),
  endTime: new Date(json.endTime),
  logCount: json.logCount,
  warningCount: json.warningCount,
  errorCount: json.errorCount,
});

const getInvocationsPath = (universeId: number, assetId: number) =>
  `/v1/universes/${universeId}/compute-functions/${assetId}/invocations`;

/**
 * Compute function invocations and logs from server-management-service.
 *
 * TODO: Replace with the generated `@rbx/client-server-management-service` client once it is
 * regenerated with these endpoints.
 */
class ComputeFunctionInvocationsApi extends BaseAPI {
  async listInvocations(
    params: ListComputeFunctionInvocationsParams,
    initOverrides?: RequestInit,
  ): Promise<ListComputeFunctionInvocationsResponse> {
    const response = await this.request(
      {
        path: getInvocationsPath(params.universeId, params.assetId),
        schemaPath: InvocationsSchemaPath,
        method: 'GET',
        headers: {},
        query: toQuery(params),
      },
      initOverrides,
    );
    return new JSONApiResponse(response, (json: ListInvocationsJSON) => ({
      invocations: (json.computeFunctionInvocations ?? []).map(toInvocation),
      nextPageToken: json.nextPageToken ?? undefined,
    })).value();
  }

  async listInvocationLogs(
    params: ListComputeFunctionInvocationLogsParams,
    initOverrides?: RequestInit,
  ): Promise<ListComputeFunctionInvocationLogsResponse> {
    const response = await this.request(
      {
        path: `${getInvocationsPath(params.universeId, params.assetId)}/${encodeURIComponent(
          params.jobId,
        )}/logs`,
        schemaPath: InvocationLogsSchemaPath,
        method: 'GET',
        headers: {},
        query: toQuery(params),
      },
      initOverrides,
    );
    return new JSONApiResponse(response, (json: ListInvocationLogsJSON) => ({
      logs: (json.computeFunctionLogs ?? []).map((log) => GameServerLogFromJSON(log)),
      nextPageToken: json.nextPageToken ?? undefined,
    })).value();
  }
}

const computeFunctionInvocationsApi = new ComputeFunctionInvocationsApi(
  createClientConfiguration('server-management', 'bedev2'),
);

export default computeFunctionInvocationsApi;
