import { ResourceType } from '@rbx/client-analytics-data-capture-management-api/v1';
import { escapeFileName } from '@modules/charts-generic/charts/exporters/GenericCsvExporter';
import { getBEDEV2ServiceBasePath } from '@modules/clients/utils/getBasePaths';

/** Long enough for Safari and Firefox to start reading a large capture before the URL is revoked. */
const BLOB_URL_REVOKE_DELAY_MS = 1000;
const ANALYTICS_DATA_CAPTURE_SERVICE_NAME = 'analytics-data-capture-management-api';
const MICROPROFILER_FULL_FILE_VARIANT = 'Full';
const INLINE_DISPOSITION = 'inline';

/**
 * Builds the data-capture download URL that serves a MicroProfiler capture's `Full` viewer HTML
 * inline (`disposition=inline`) so the browser opens it in an isolated sandboxed tab.
 */
export const getClientSessionMicroprofilerViewerUrl = ({
  universeId,
  captureId,
}: {
  readonly universeId: number | undefined;
  readonly captureId: string | undefined;
}): string | undefined => {
  if (universeId == null || !Number.isSafeInteger(universeId) || universeId <= 0) {
    return undefined;
  }
  const trimmedCaptureId = captureId?.trim();
  if (!trimmedCaptureId) {
    return undefined;
  }
  const basePath = getBEDEV2ServiceBasePath(ANALYTICS_DATA_CAPTURE_SERVICE_NAME);
  const path = `/v1/resources/${encodeURIComponent(ResourceType.Universe)}/${encodeURIComponent(String(universeId))}/captures/${encodeURIComponent(trimmedCaptureId)}:download`;
  const params = new URLSearchParams({
    fileVariant: MICROPROFILER_FULL_FILE_VARIANT,
    disposition: INLINE_DISPOSITION,
  });
  return `${basePath}${path}?${params.toString()}`;
};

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
