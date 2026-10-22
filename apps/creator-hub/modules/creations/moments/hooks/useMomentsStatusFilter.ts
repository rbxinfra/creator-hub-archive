import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import { useQueryParams } from '@modules/miscellaneous/hooks';
import { getMomentsCreationsQueryKeyPrefix } from '@modules/react-query/momentsCreations/momentsCreationsQueries';
import {
  getMomentCreationStatusFilterTabs,
  MomentCreationStatus,
  type MomentCreationStatusFilterTab,
} from '../types/MomentCreation';
import useMomentsModeratedTabEnabled from './useMomentsModeratedTabEnabled';

const parseMomentStatusFilter = (
  value: string | string[] | undefined | null,
  enabledTabs: readonly MomentCreationStatusFilterTab[],
): MomentCreationStatusFilterTab => {
  const raw = value == null ? undefined : Array.isArray(value) ? value[0] : value;
  const matchedTab = enabledTabs.find((tab) => tab === raw);

  if (matchedTab) {
    return matchedTab;
  }

  return MomentCreationStatus.DRAFT;
};

export const useMomentsStatusFilter = () => {
  const [{ momentStatus }, setQueryParams] = useQueryParams(['momentStatus']);
  const queryClient = useQueryClient();
  const { user } = useAuthentication();
  const isModeratedTabEnabled = useMomentsModeratedTabEnabled();
  const statusTabs = getMomentCreationStatusFilterTabs(isModeratedTabEnabled);

  // A `?momentStatus=moderated` link falls back to Draft while the flag is off or still resolving.
  const statusTab = parseMomentStatusFilter(momentStatus, statusTabs);

  const setStatusTab = useCallback(
    (status: MomentCreationStatusFilterTab) => {
      setQueryParams({ momentStatus: status });
      // Refetch moments when switching into the Active tab so freshly published
      // moments appear without waiting for a manual reload. The flag-agnostic prefix is used so the
      // invalidation lands regardless of which feed-id mode populated the cache.
      if (status === MomentCreationStatus.ACTIVE) {
        void queryClient.invalidateQueries({
          queryKey: getMomentsCreationsQueryKeyPrefix(user?.id),
        });
      }
    },
    [queryClient, setQueryParams, user?.id],
  );

  return { statusTab, statusTabs, setStatusTab };
};
