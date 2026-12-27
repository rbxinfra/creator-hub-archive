import type { DataCaptureConfig } from './dataCaptureConfig';

/** Collection progress comes from a separate API. These values are placeholders until then. */
export const DataCaptureRequestStatus = {
  Requested: 'Requested',
  Collecting: 'Collecting',
  Ready: 'Ready',
} as const;

export type DataCaptureRequestStatus =
  (typeof DataCaptureRequestStatus)[keyof typeof DataCaptureRequestStatus];

export type DataCaptureCollectionState = {
  status: DataCaptureRequestStatus;
  collectedCount: number;
};

export type SaveDataCaptureRequest = {
  key: string;
  config: DataCaptureConfig;
};

export type DataCaptureRequestRow = {
  key: string;
  lastModifiedTime: string;
  config: DataCaptureConfig;
  status: DataCaptureRequestStatus;
  collectedCount: number;
};
