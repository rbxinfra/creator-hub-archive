import { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { SnapshotView } from '@rbx/client-rights/v1';
import rightsClient from '@modules/clients/rights';

const POLL_INTERVAL_MS = 2000;
const MAX_POLLS = 10;

const SnapshotViewStatus = {
  Pending: 'Pending',
  Success: 'Success',
  Expired: 'Expired',
  Error: 'Error',
} as const;

const snapshotViewQueryKey = (viewId: string) => ['snapshotView', viewId];

/**
 * Polls `getSnapshotView` until the view resolves from "Pending" to a terminal
 * status ("Success", "Expired", "Error"), or until MAX_POLLS is reached as a
 * client-side safety net.
 */
const useSnapshotViewPolling = (viewId: string | undefined) => {
  const pollCountRef = useRef(0);
  const prevViewIdRef = useRef(viewId);

  // oxlint-disable-next-line react/refs -- render-time reset so the poll count restarts before the query for a new viewId runs
  if (prevViewIdRef.current !== viewId) {
    // oxlint-disable-next-line react/refs -- render-time reset so the poll count restarts before the query for a new viewId runs
    prevViewIdRef.current = viewId;
    // oxlint-disable-next-line react/refs -- render-time reset so the poll count restarts before the query for a new viewId runs
    pollCountRef.current = 0;
  }

  const query = useQuery<SnapshotView>({
    queryKey: snapshotViewQueryKey(viewId ?? ''),
    queryFn: () => {
      pollCountRef.current += 1;
      // oxlint-disable-next-line typescript/no-non-null-assertion -- query is enabled only when viewId is set
      return rightsClient.getSnapshotView(viewId!);
    },
    enabled: !!viewId,
    refetchInterval: (q) => {
      if (pollCountRef.current >= MAX_POLLS) {
        return false;
      }
      const view = q.state.data;
      if (!view || view.status === SnapshotViewStatus.Pending) {
        return POLL_INTERVAL_MS;
      }
      return false;
    },
  });

  // oxlint-disable-next-line react/refs -- the poll count lives in a ref so polling does not re-render
  const reachedMaxPolls = pollCountRef.current >= MAX_POLLS;
  const isTimedOut = reachedMaxPolls && query.data?.status === SnapshotViewStatus.Pending;

  // oxlint-disable-next-line @tanstack/query/no-rest-destructuring -- returning the whole query result is this hook's API
  return { ...query, isTimedOut };
};

export default useSnapshotViewPolling;
