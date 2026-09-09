import { PlaceApi, PlaySessionApi } from '@rbx/client-universe-session-metadata-service/v1';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';

const configuration = createClientConfiguration('universe-session-metadata-service', 'bedev2');

export const playSessionApi = new PlaySessionApi(configuration);
export const placeApi = new PlaceApi(configuration);
