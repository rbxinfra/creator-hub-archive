import { useMemo } from 'react';
import { useOnboardingState } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import {
  getOnboardingStatus,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import { canViewWalletOverview } from '@modules/creator-wallets/utils/onboardingLanding';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';

/** Whether the selected workspace has a created wallet account (`accountCreated` or `verified`). */
const useWalletAccountAccess = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const currentGroup = useCurrentGroup();
  const walletTarget = useMemo(
    () => (currentGroup ? { groupId: String(currentGroup.id) } : undefined),
    [currentGroup],
  );
  const { data, isLoading, isLoadingError, isFetchedAfterMount, refetch } = useOnboardingState(
    walletTarget,
    { enabled },
  );
  const onboardingStatus = data?.onboardingState ? getOnboardingStatus(data.onboardingState) : null;

  return {
    hasWalletAccount: isWalletAccountOpen(onboardingStatus),
    canViewOverview:
      data !== undefined &&
      canViewWalletOverview(onboardingStatus, data.eligibility?.ineligible !== undefined),
    isLoading,
    isFetchedAfterMount,
    // Only the first load; a failed background refetch keeps the cached state.
    isLoadingError,
    refetch,
  };
};

export default useWalletAccountAccess;
