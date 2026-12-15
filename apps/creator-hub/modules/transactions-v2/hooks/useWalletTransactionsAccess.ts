import { useFlag } from '@rbx/flags';
import { newCreatorWallets } from '@generated/flags/creatorBusiness';
import useWalletAccountAccess from '@modules/finance/hooks/useWalletAccountAccess';
import { useCurrentGroup } from '@modules/providers/groups/GroupsProvider';

/** Wallet transaction features need the wallets flag, an individual workspace, and an open wallet. */
const useWalletTransactionsAccess = () => {
  const { ready, value } = useFlag(newCreatorWallets);
  const isIndividualWorkspace = !useCurrentGroup();
  const enabled = ready && value && isIndividualWorkspace;
  const { hasWalletAccount, isLoading, isFetchedAfterMount } = useWalletAccountAccess({ enabled });

  return {
    hasWalletTransactions: enabled && hasWalletAccount,
    // Only the first check since mount. Retrying a failed check must not unmount the tabs.
    isLoading: !ready || (isLoading && !isFetchedAfterMount),
  };
};

export default useWalletTransactionsAccess;
