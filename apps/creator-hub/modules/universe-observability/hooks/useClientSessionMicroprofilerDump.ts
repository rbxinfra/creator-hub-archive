import { useCallback } from 'react';
import { ResourceType } from '@rbx/client-analytics-data-capture-management-api/v1';
import { captureDownloadApi } from '../clients/analyticsDataCaptureApi';
import {
  ClientSessionDumpType,
  type ClientSessionDumpRange,
  type ClientSessionDumpResult,
  type ClientSessionMicroprofilerFrame,
} from '../types/ClientSessionDump';
import { parseMicroprofilerFrameTimes, readBlobAsJson } from '../utils/clientSessionDumpParsers';
import useClientSessionDump from './useClientSessionDump';

const FILE_VARIANT_FRAME_TIMES = 'FrameTimes';

type UseClientSessionMicroprofilerDumpParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
};

const useClientSessionMicroprofilerDump = ({
  universeId,
  sessionId,
  jobId,
}: UseClientSessionMicroprofilerDumpParams): ClientSessionDumpResult<
  readonly ClientSessionMicroprofilerFrame[]
> => {
  const fetchDump = useCallback(
    async ({ captureId }: ClientSessionDumpRange, signal: AbortSignal) => {
      if (universeId == null) {
        throw new Error('A universe ID is required to download a MicroProfiler dump.');
      }
      const blob = await captureDownloadApi.captureDownloadDownloadCapture(
        {
          resourceType: ResourceType.Universe,
          resourceId: String(universeId),
          captureId,
          fileVariant: FILE_VARIANT_FRAME_TIMES,
        },
        { signal },
      );
      return parseMicroprofilerFrameTimes(await readBlobAsJson(blob));
    },
    [universeId],
  );

  return useClientSessionDump({
    universeId,
    sessionId,
    jobId,
    type: ClientSessionDumpType.Microprofiler,
    fetchDump,
  });
};

export default useClientSessionMicroprofilerDump;
