import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthentication } from '@modules/authentication/providers';
import creatorWalletsClient, {
  RfiStatus,
  RfiType,
  type WalletRfi,
} from '@modules/clients/creatorWallets';

/** The kinds of request the RFI Center can show, in tab order. */
export const WalletRfiKinds = ['onboarding', 'transaction'] as const;
export type WalletRfiKind = (typeof WalletRfiKinds)[number];

const RfiTypeByKind: Record<WalletRfiKind, RfiType> = {
  onboarding: RfiType.Kyc,
  transaction: RfiType.Transaction,
};

/** The list is the signed-in creator's own, so the key carries their id. */
const getOpenWalletRfisQueryKey = (userId: number | undefined) =>
  ['creatorWallets', 'rfis', 'self', userId, RfiStatus.ActionRequired] as const;

/**
 * Airwallex reports an answered request through a webhook, so a read right after submitting can
 * still say it is open. Keeping the list fresh for a minute lets the answered request stay cleared
 * while the creator returns to the overview.
 */
const OpenWalletRfisStaleMs = 60 * 1000;

/** A wallet has at most a handful of open requests, so this is only a guard against a bad cursor. */
const MaxPages = 10;

const listOpenWalletRfis = async (signal: AbortSignal): Promise<WalletRfi[]> => {
  const rfis: WalletRfi[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MaxPages; page += 1) {
    // Each page needs the previous page's cursor.
    const response = await creatorWalletsClient.listRfis(
      { status: RfiStatus.ActionRequired, cursor },
      { signal },
    );
    rfis.push(...(response.rfis ?? []));
    cursor = response.nextCursor || undefined;
    if (!cursor) {
      break;
    }
  }
  return rfis;
};

/** The kinds of request the creator still has to answer, in tab order. */
const getOpenWalletRfiKinds = (rfis: WalletRfi[] | undefined): WalletRfiKind[] =>
  WalletRfiKinds.filter((kind) => rfis?.some((rfi) => rfi.type === RfiTypeByKind[kind]));

/** The open requests for information on the signed-in creator's own wallet. */
export const useOpenWalletRfis = ({ enabled = true }: { enabled?: boolean } = {}) => {
  const { user } = useAuthentication();
  const rfis = useQuery({
    queryKey: getOpenWalletRfisQueryKey(user?.id),
    queryFn: ({ signal }) => listOpenWalletRfis(signal),
    staleTime: OpenWalletRfisStaleMs,
    enabled: enabled && Boolean(user),
  });
  const { refetch: refetchRfis } = rfis;
  const refetch = useCallback(() => {
    refetchRfis().catch(() => undefined);
  }, [refetchRfis]);

  return {
    openKinds: getOpenWalletRfiKinds(rfis.data),
    isLoading: rfis.isLoading,
    // Only a failed first load is an error; a failed refetch keeps showing the cached list.
    isLoadingError: rfis.isLoadingError,
    refetch,
  };
};

/** Clears one kind of request from the cached list once the creator has answered it. */
export const useCloseWalletRfi = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthentication();
  const userId = user?.id;
  return useCallback(
    (kind: WalletRfiKind) => {
      const queryKey = getOpenWalletRfisQueryKey(userId);
      // A read already in flight would bring the answered request back.
      queryClient.cancelQueries({ queryKey }).catch(() => undefined);
      queryClient.setQueryData<WalletRfi[]>(queryKey, (rfis) =>
        rfis?.filter((rfi) => rfi.type !== RfiTypeByKind[kind]),
      );
    },
    [queryClient, userId],
  );
};
