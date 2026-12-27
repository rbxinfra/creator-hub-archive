import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ResourceType } from '@rbx/client-analytics-data-capture-management-api/v1';
import { captureDownloadApi } from '../clients/analyticsDataCaptureApi';
import {
  getClientSessionMicroprofilerCaptureFileName,
  saveMicroprofilerCaptureBlob,
} from '../utils/clientSessionMicroprofilerCaptureFile';

const FILE_VARIANT_FULL = 'Full';

type UseDownloadClientSessionMicroprofilerCaptureParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
};

type DownloadClientSessionMicroprofilerCaptureVariables = {
  readonly captureId: string;
  readonly captureStartTimeMs?: number;
};

const getClientSessionMicroprofilerCaptureQueryKey = ({
  universeId,
  captureId,
}: {
  readonly universeId: number | undefined;
  readonly captureId: string | undefined;
}) =>
  [
    'universe-observability',
    'client-session-microprofiler-capture',
    { universeId, captureId },
  ] as const;

/**
 * Downloads the MicroProfiler capture's `Full` viewer file (`.x.html`) from the data capture
 * download endpoint (reusing any `Blob` already cached in React Query and populating the cache on
 * miss) and saves it to disk so the creator can open it locally (`file://`).
 */
const useDownloadClientSessionMicroprofilerCapture = ({
  universeId,
  sessionId,
  jobId,
}: UseDownloadClientSessionMicroprofilerCaptureParams) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      captureId,
      captureStartTimeMs,
    }: DownloadClientSessionMicroprofilerCaptureVariables) => {
      if (universeId == null || universeId <= 0) {
        throw new Error('A universe ID is required to download a MicroProfiler capture.');
      }
      if (!captureId) {
        throw new Error('A capture ID is required to download a MicroProfiler capture.');
      }

      const queryKey = getClientSessionMicroprofilerCaptureQueryKey({ universeId, captureId });
      let blob = queryClient.getQueryData<Blob>(queryKey);
      if (!blob) {
        blob = await captureDownloadApi.captureDownloadDownloadCapture({
          resourceType: ResourceType.Universe,
          resourceId: String(universeId),
          captureId,
          fileVariant: FILE_VARIANT_FULL,
        });
        queryClient.setQueryData(queryKey, blob);
      }
      saveMicroprofilerCaptureBlob(
        blob,
        getClientSessionMicroprofilerCaptureFileName({
          captureId,
          sessionId: jobId ?? sessionId,
          captureStartTimeMs,
        }),
      );
    },
  });
};

export default useDownloadClientSessionMicroprofilerCapture;
