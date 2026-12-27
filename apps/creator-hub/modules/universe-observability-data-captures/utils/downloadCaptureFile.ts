import { CaptureDataSource, type CaptureObject } from '../types/dataCapture';

/**
 * The name the API gives the file in `Content-Disposition`, which `fetch` ignores. A MicroProfiler
 * capture is a viewer page and a Scene Analysis capture is JSON.
 */
export const captureFileName = (
  capture: Pick<CaptureObject, 'captureId' | 'dataSource'>,
): string =>
  capture.dataSource === CaptureDataSource.MicroProfiler
    ? `microprofiler-${capture.captureId}.x.html`
    : `scene-analysis-${capture.captureId}.json`;

/** Long enough for Safari and Firefox to start reading a large capture before the URL is revoked. */
const BLOB_URL_REVOKE_DELAY_MS = 1000;

/** Saves a blob through a temporary link, so the browser downloads it and no page navigates. */
export const saveBlobAsFile = (blob: Blob, fileName: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking immediately can cancel the download before the browser has read the blob.
  window.setTimeout(() => URL.revokeObjectURL(url), BLOB_URL_REVOKE_DELAY_MS);
};
