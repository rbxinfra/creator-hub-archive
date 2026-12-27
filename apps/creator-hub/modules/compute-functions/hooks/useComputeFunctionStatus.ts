import { useQuery } from '@tanstack/react-query';
import getResponseFromError from '@modules/clients/utils/getResponseFromError';
import computeFunctionStatusApi from '../clients/computeFunctionStatusClient';
import { DeploymentStatusPollIntervalMs } from '../constants/computeFunctionConstants';
import { getComputeFunctionsQueryKey } from './useComputeFunctions';

// Under the universe's key, so saving a function refreshes its status too.
export const getComputeFunctionStatusQueryKey = (
  universeId: number | undefined,
  assetId: number | undefined,
) => [...getComputeFunctionsQueryKey(universeId), 'status', assetId] as const;

/**
 * Polls while the page is open; React Query pauses it in background tabs. A 404 means the caller
 * can't see this function's deployment, so it stops polling.
 */
const useComputeFunctionStatus = (
  universeId: number | undefined,
  assetId: number | undefined,
  enabled = true,
) =>
  useQuery({
    queryKey: getComputeFunctionStatusQueryKey(universeId, assetId),
    queryFn: ({ signal }) => computeFunctionStatusApi.getStatus(assetId ?? 0, { signal }),
    enabled: enabled && assetId != null,
    refetchInterval: (query) =>
      getResponseFromError(query.state.error)?.status === 404
        ? false
        : DeploymentStatusPollIntervalMs,
  });

export default useComputeFunctionStatus;
