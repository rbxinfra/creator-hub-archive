import { BaseAPI, JSONApiResponse } from '@rbx/clients-core';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';
import type {
  ComputeFunctionDeploymentState,
  ComputeFunctionDeploymentStatus,
} from '../types/ComputeFunctionDeploymentStatus';

// gRPC JSON transcoding writes enums by name and int64 as a string.
type StatusJSON = {
  status?: string | null;
  version?: string | number | null;
};

const StatusSchemaPath = '/v1beta1/compute-functions/{assetId}/status';
const StatusPrefix = 'COMPUTE_FUNCTION_DEPLOYMENT_STATUS_';

const StatesByName: Record<string, ComputeFunctionDeploymentState> = {
  NOT_DEPLOYED: 'NotDeployed',
  DEPLOYING: 'Deploying',
  RUNNING: 'Running',
  STOPPING: 'Stopping',
  STOPPED: 'Stopped',
  FAILED: 'Failed',
};

export const toDeploymentStatus = (json: StatusJSON): ComputeFunctionDeploymentStatus => {
  const name = json.status?.startsWith(StatusPrefix)
    ? json.status.slice(StatusPrefix.length)
    : undefined;
  const version = Number(json.version ?? 0);
  return {
    state: name ? StatesByName[name] : undefined,
    version: Number.isSafeInteger(version) && version > 0 ? version : 0,
  };
};

/**
 * Deployment status from compute-function-service.
 *
 * TODO: Replace with a generated client once compute-function-service publishes one.
 */
class ComputeFunctionStatusApi extends BaseAPI {
  async getStatus(
    assetId: number,
    initOverrides?: RequestInit,
  ): Promise<ComputeFunctionDeploymentStatus> {
    const response = await this.request(
      {
        path: `/v1beta1/compute-functions/${assetId}/status`,
        schemaPath: StatusSchemaPath,
        method: 'GET',
        headers: {},
      },
      initOverrides,
    );
    return new JSONApiResponse(response, toDeploymentStatus).value();
  }
}

const computeFunctionStatusApi = new ComputeFunctionStatusApi(
  createClientConfiguration('compute-functions', 'bedev2'),
);

export default computeFunctionStatusApi;
