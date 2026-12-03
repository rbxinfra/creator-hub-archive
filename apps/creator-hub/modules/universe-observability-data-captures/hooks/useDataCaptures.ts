import { useQuery } from '@tanstack/react-query';
import type { DateRangeSelection } from '@modules/universe-observability/types/Filters';
import {
  dataCapturesQueryKey,
  useDataCaptureClientOrNull,
} from '../components/DataCaptureClientProvider';
import type { DataCollectedFilters } from '../types/dataCaptureFilters';
import { toCaptureQueryRequest } from '../types/dataCaptureFilters';
import type { DataCaptureSurface } from '../types/dataCaptureRequestFormValues';

export type DataCapturesQuery = {
  readonly surface: DataCaptureSurface;
  readonly filters: DataCollectedFilters;
  readonly dateRange: DateRangeSelection;
  readonly captureRequestKey?: string;
};

const useDataCaptures = (universeId: number, query: DataCapturesQuery, enabled: boolean) => {
  const client = useDataCaptureClientOrNull();
  return useQuery({
    // The key is the preset and filters. The relative start is resolved in the query function, so
    // a reload keeps this key and still asks for a window that ends at the server's current time.
    queryKey: dataCapturesQueryKey(universeId, query),
    enabled: enabled && client !== null && Number.isFinite(universeId) && universeId > 0,
    queryFn: ({ signal }) => {
      if (client === null) {
        throw new Error('useDataCaptures requires a DataCaptureClientProvider');
      }
      return client.queryCaptures(
        universeId,
        toCaptureQueryRequest(
          query.surface,
          query.filters,
          query.dateRange,
          new Date(),
          query.captureRequestKey,
        ),
        signal,
      );
    },
  });
};

export default useDataCaptures;
