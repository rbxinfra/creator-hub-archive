import {
  CaptureApi,
  CaptureDownloadApi,
} from '@rbx/client-analytics-data-capture-management-api/v1';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';

const config = createClientConfiguration('analytics-data-capture-management-api', 'bedev2');

export const dataCaptureQueryApi = new CaptureApi(config);
export const dataCaptureDownloadApi = new CaptureDownloadApi(config);
