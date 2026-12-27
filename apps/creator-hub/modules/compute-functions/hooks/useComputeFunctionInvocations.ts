import { useInfiniteQuery } from '@tanstack/react-query';
import computeFunctionInvocationsApi from '../clients/computeFunctionInvocationsClient';
import { InvocationsPageSize } from '../constants/computeFunctionConstants';
import type { ComputeFunctionInvocationSort } from '../types/ComputeFunctionInvocation';

export const toInvocationsOrderBy = ({ field, direction }: ComputeFunctionInvocationSort) =>
  `${field} ${direction}`;

type InvocationsFilter = {
  /** Only show invocations of this version. */
  version?: number;
  /** Only show runs of this invocation id. */
  invocationId?: string;
};

/** CEL filter for the version and invocation id, or no filter when neither is set. */
export const toInvocationsFilter = ({ version, invocationId }: InvocationsFilter) => {
  // The API's CEL strings have no escapes, so quote characters can't be part of a search.
  const id = invocationId?.replaceAll(/["']/g, '').trim();
  const conditions = [
    ...(version == null ? [] : [`asset_version == ${version}`]),
    ...(id ? [`invocation_id == "${id}"`] : []),
  ];
  return conditions.length > 0 ? conditions.join(' && ') : undefined;
};

type UseComputeFunctionInvocationsParams = InvocationsFilter & {
  universeId: number | undefined;
  assetId: number | undefined;
  sort: ComputeFunctionInvocationSort;
  enabled?: boolean;
};

const useComputeFunctionInvocations = ({
  universeId,
  assetId,
  sort,
  version,
  invocationId,
  enabled = true,
}: UseComputeFunctionInvocationsParams) => {
  const orderBy = toInvocationsOrderBy(sort);
  const filter = toInvocationsFilter({ version, invocationId });
  return useInfiniteQuery({
    queryKey: ['computeFunctions', 'invocations', { universeId, assetId, orderBy, filter }],
    queryFn: ({ pageParam: pageToken, signal }) =>
      computeFunctionInvocationsApi.listInvocations(
        {
          universeId: universeId ?? 0,
          assetId: assetId ?? 0,
          maxPageSize: InvocationsPageSize,
          pageToken: pageToken || undefined,
          orderBy,
          filter,
        },
        { signal },
      ),
    initialPageParam: '',
    getNextPageParam: (lastPage) => lastPage.nextPageToken,
    enabled: enabled && universeId != null && assetId != null,
  });
};

export default useComputeFunctionInvocations;
