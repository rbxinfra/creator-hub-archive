import { useMemo } from 'react';
import { useOnboardingState } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import {
  getOnboardingStatus,
  isWalletAccountOpen,
} from '@modules/creator-wallets/types/creatorWalletsApi';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';

/** Whether the selected workspace has a created wallet account (`accountCreated` or `verified`). */
const useWalletAccountAccess = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const currentGroup = useCurrentGroup();
  const walletTarget = useMemo(
    () => (currentGroup ? { groupId: String(currentGroup.id) } : undefined),
    [currentGroup],
  );
  const { data, isLoading, isLoadingError, refetch } = useOnboardingState(walletTarget, {
    enabled,
  });
  const onboardingState = data?.onboardingState;

  return {
    hasWalletAccount: isWalletAccountOpen(
      onboardingState ? getOnboardingStatus(onboardingState) : null,
    ),
    isLoading,
    // Only the first load; a failed background refetch keeps the cached state.
    isLoadingError,
    refetch,
  };
};

export default useWalletAccountAccess;
