import { escapeFileName } from '@modules/charts-generic/charts/exporters/GenericCsvExporter';

/** Long enough for Safari and Firefox to start reading a large capture before the URL is revoked. */
const BLOB_URL_REVOKE_DELAY_MS = 1000;

/** `YYYYMMDD-HHMMSS` in UTC, the stamp the MicroProfiler gives its own exports. */
const formatCaptureTimestamp = (timestampMs: number): string =>
  new Date(timestampMs).toISOString().slice(0, 19).replaceAll(/[-:]/g, '').replace('T', '-');

export const getClientSessionMicroprofilerCaptureFileName = ({
  captureId,
  sessionId,
  captureStartTimeMs,
}: {
  readonly captureId: string;
  readonly sessionId: string | undefined;
  readonly captureStartTimeMs: number | undefined;
}): string => {
  if (sessionId && captureStartTimeMs !== undefined) {
    return `microprofile-${escapeFileName(sessionId)}-${formatCaptureTimestamp(captureStartTimeMs)}.x.html`;
  }
  return `microprofiler-${escapeFileName(captureId)}.x.html`;
};

/** Saves a blob through a temporary link, so the browser downloads it and no page navigates. */
export const saveMicroprofilerCaptureBlob = (blob: Blob, fileName: string): void => {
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
