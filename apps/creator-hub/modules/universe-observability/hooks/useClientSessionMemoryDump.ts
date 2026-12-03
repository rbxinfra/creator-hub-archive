import { useCallback } from 'react';
import { ResourceType } from '@rbx/client-analytics-data-capture-management-api/v1';
import { captureDownloadApi } from '../clients/analyticsDataCaptureApi';
import {
  ClientSessionDumpType,
  type ClientSessionDumpRange,
  type ClientSessionDumpResult,
  type ClientSessionSceneAnalysisDump,
} from '../types/ClientSessionDump';
import { parseSceneAnalysisDump, readBlobAsJson } from '../utils/clientSessionDumpParsers';
import useClientSessionDump from './useClientSessionDump';

const FILE_VARIANT_FULL = 'Full';

type UseClientSessionMemoryDumpParams = {
  readonly universeId: number | undefined;
  readonly sessionId: string | undefined;
  readonly jobId?: string;
};

const useClientSessionMemoryDump = ({
  universeId,
  sessionId,
  jobId,
}: UseClientSessionMemoryDumpParams): ClientSessionDumpResult<ClientSessionSceneAnalysisDump> => {
  const fetchDump = useCallback(
    async ({ captureId, sceneAnalysisQuery }: ClientSessionDumpRange, signal: AbortSignal) => {
      if (universeId == null) {
        throw new Error('A universe ID is required to download a Scene Analysis capture.');
      }
      if (sceneAnalysisQuery === undefined) {
        throw new Error('A Scene Analysis query is required to parse the capture.');
      }
      const blob = await captureDownloadApi.captureDownloadDownloadCapture(
        {
          resourceType: ResourceType.Universe,
          resourceId: String(universeId),
          captureId,
          fileVariant: FILE_VARIANT_FULL,
        },
        { signal },
      );
      return parseSceneAnalysisDump(await readBlobAsJson(blob), sceneAnalysisQuery);
    },
    [universeId],
  );

  return useClientSessionDump({
    universeId,
    sessionId,
    jobId,
    type: ClientSessionDumpType.Memory,
    fetchDump,
  });
};

export default useClientSessionMemoryDump;
