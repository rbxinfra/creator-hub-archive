import {
  CaptureApi,
  CaptureDownloadApi,
} from '@rbx/client-analytics-data-capture-management-api/v1';
import { createClientConfiguration } from '@modules/clients/utils/createClientConfiguration';

const configuration = createClientConfiguration('analytics-data-capture-management-api', 'bedev2');

export const captureApi = new CaptureApi(configuration);
export const captureDownloadApi = new CaptureDownloadApi(configuration);
