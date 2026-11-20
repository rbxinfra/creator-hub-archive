import { useQuery } from '@tanstack/react-query';
import { useCurrentGame } from '@modules/providers/game/GameProvider';
import {
  dataCaptureEngineVersionsQueryKey,
  useDataCaptureClientOrNull,
} from '../components/DataCaptureClientProvider';

/** Newest first, comparing each dotted segment as a number. */
const sortEngineVersions = (versions: readonly string[]): string[] =>
  [...versions].sort((left, right) => right.localeCompare(left, undefined, { numeric: true }));

/** Engine versions the universe's servers have run, read from the root place. */
const useDataCaptureEngineVersions = (universeId: number) => {
  const client = useDataCaptureClientOrNull();
  const { gameDetails } = useCurrentGame();
  const rootPlaceId = gameDetails?.rootPlaceId ?? 0;

  return useQuery({
    queryKey: dataCaptureEngineVersionsQueryKey(universeId, rootPlaceId),
    enabled: client !== null && universeId > 0 && rootPlaceId > 0,
    queryFn: () => {
      if (client === null) {
        throw new Error('useDataCaptureEngineVersions requires a DataCaptureClientProvider');
      }
      return client.listEngineVersions(universeId, rootPlaceId);
    },
    select: sortEngineVersions,
  });
};

export default useDataCaptureEngineVersions;
