import type {
  V1UniversesUniverseIdIarcActivitiesGetRequest,
  V1UniversesUniverseIdIarcActivitiesIdGetRequest,
  ListIarcActivitiesResponse,
  GetIarcActivityResponse,
} from '@rbx/client-iarc-activity-service/v1';
import { IarcActivityServiceAPIApi } from '@rbx/client-iarc-activity-service/v1';
import { createClientConfiguration } from '../../clients/createClientConfiguration';

export type {
  IarcActivity,
  IarcActivityType,
  ListIarcActivitiesResponse,
  GetIarcActivityResponse,
} from '@rbx/client-iarc-activity-service/v1';

// Built lazily on first use (not at import) so the host's `configureCreatorPublishingClients` runs
// before `createClientConfiguration` reads the injected logger.
let iarcActivityServiceApi: IarcActivityServiceAPIApi | undefined;

const getApi = (): IarcActivityServiceAPIApi => {
  if (!iarcActivityServiceApi) {
    const configuration = createClientConfiguration('iarc-activity-service', 'bedev2');
    iarcActivityServiceApi = new IarcActivityServiceAPIApi(configuration);
  }
  return iarcActivityServiceApi;
};

export interface IarcActivityServiceClient {
  listIarcActivities(
    universeId: number,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListIarcActivitiesResponse>;
  getIarcActivity(universeId: number, id: string): Promise<GetIarcActivityResponse>;
}

const iarcActivityServiceClient: IarcActivityServiceClient = {
  listIarcActivities(
    universeId: number,
    pageSize?: number,
    pageToken?: string,
  ): Promise<ListIarcActivitiesResponse> {
    const request: V1UniversesUniverseIdIarcActivitiesGetRequest = {
      universeId,
      pageSize,
      pageToken,
    };
    return getApi().v1UniversesUniverseIdIarcActivitiesGet(request);
  },
  getIarcActivity(universeId: number, id: string): Promise<GetIarcActivityResponse> {
    const request: V1UniversesUniverseIdIarcActivitiesIdGetRequest = {
      universeId,
      id,
    };
    return getApi().v1UniversesUniverseIdIarcActivitiesIdGet(request);
  },
};

export default iarcActivityServiceClient;
