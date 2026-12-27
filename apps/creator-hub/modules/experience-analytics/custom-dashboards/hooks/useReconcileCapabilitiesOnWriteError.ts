import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CustomDashboardPermissionDeniedError,
  CustomDashboardQuotaExceededError,
  CustomDashboardValidationError,
} from '../errors';
import { customDashboardQueryKeys } from './customDashboardsQueryConfig';

export type ReconcileCapabilitiesOnWriteError = (error: unknown) => void;

function isCapabilitiesRejection(error: unknown): boolean {
  return (
    error instanceof CustomDashboardPermissionDeniedError ||
    error instanceof CustomDashboardValidationError ||
    error instanceof CustomDashboardQuotaExceededError
  );
}

/**
 * Refresh after a rejection that may reflect stale permissions or limits.
 * List-backed surfaces disable the capabilities fetch, so invalidate their
 * list too; the list response writes the fresh answer into the shared entry.
 * Avoid invalidating the universe prefix, which includes the editor's detail
 * query while it holds an unsaved draft.
 */
export function useReconcileCapabilitiesOnWriteError(
  universeId: number,
): ReconcileCapabilitiesOnWriteError {
  const queryClient = useQueryClient();

  return useCallback(
    (error: unknown) => {
      if (!isCapabilitiesRejection(error)) {
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: customDashboardQueryKeys.capabilities(universeId),
      });
      void queryClient.invalidateQueries({
        queryKey: customDashboardQueryKeys.list(universeId),
      });
    },
    [queryClient, universeId],
  );
}
