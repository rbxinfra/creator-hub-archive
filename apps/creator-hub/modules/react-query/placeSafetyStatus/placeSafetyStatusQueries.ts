import { queryOptions, skipToken } from '@tanstack/react-query';
import placeSafetyStatusApi from '@modules/clients/placeSafetyStatus';

// Covers consumers that mount later in the same page load, such as the IXP-gated reach banner.
const PLACE_SAFETY_STATUS_STALE_TIME_MS = 30_000;

export const getPlaceSafetyStatusQueryKey = (rootPlaceId: number | undefined) =>
  ['placeSafetyStatus', rootPlaceId] as const;

// One cache entry for audience reach and the sequestration banners. Each maps it with `select`.
export const placeSafetyStatusQueryOptions = (rootPlaceId: number | undefined) =>
  queryOptions({
    queryKey: getPlaceSafetyStatusQueryKey(rootPlaceId),
    queryFn: rootPlaceId
      ? async () => {
          const response = await placeSafetyStatusApi.getPlaceSafetyStatusById(rootPlaceId);
          return response.placeSafetyStatus ?? null;
        }
      : skipToken,
    staleTime: PLACE_SAFETY_STATUS_STALE_TIME_MS,
  });
