import { useQuery } from '@tanstack/react-query';
import {
  dataCapturesQueryKey,
  useDataCaptureClientOrNull,
} from '../components/DataCaptureClientProvider';
import type { CaptureQueryRequest } from '../types/dataCapture';

const useDataCaptures = (universeId: number, request: CaptureQueryRequest, enabled: boolean) => {
  const client = useDataCaptureClientOrNull();
  return useQuery({
    queryKey: dataCapturesQueryKey(universeId, request),
    enabled: enabled && client !== null && Number.isFinite(universeId) && universeId > 0,
    queryFn: () => {
      if (client === null) {
        throw new Error('useDataCaptures requires a DataCaptureClientProvider');
      }
      return client.queryCaptures(universeId, request);
    },
  });
};

export default useDataCaptures;
