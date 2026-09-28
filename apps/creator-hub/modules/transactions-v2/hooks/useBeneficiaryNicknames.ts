import { useQuery } from '@tanstack/react-query';
import { HolderType } from '@rbx/client-transaction-history-api/v1';
import type { ListBeneficiariesResponse } from '@modules/clients/creatorWallets';
import { creatorWalletsKeys } from '@modules/creator-wallets/hooks/useCreatorWalletsApi';
import { listBeneficiaries } from '@modules/creator-wallets/utils/creatorWalletsApiClient';

const BeneficiaryNicknamesStaleTimeMs = 5 * 60 * 1000;

export interface BeneficiaryNicknamesParams {
  holderType: HolderType;
  holderId: string;
  enabled: boolean;
}

const toNicknames = (response: ListBeneficiariesResponse): ReadonlyMap<string, string> =>
  new Map(
    (response.beneficiaries ?? []).flatMap(({ beneficiaryId, nickname }) => {
      const name = nickname?.trim();
      return beneficiaryId && name ? [[beneficiaryId, name] as const] : [];
    }),
  );

/**
 * Nicknames for the holder's beneficiaries, including archived ones, keyed by beneficiary ID.
 * Callers fall back to the ID while loading or when the lookup fails.
 */
const useBeneficiaryNicknames = ({ holderType, holderId, enabled }: BeneficiaryNicknamesParams) => {
  const groupId = holderType === HolderType.Group ? holderId : undefined;
  return useQuery({
    queryKey: creatorWalletsKeys.beneficiaries(groupId, true),
    queryFn: ({ signal }) => listBeneficiaries(groupId, { signal }, { includeArchived: true }),
    select: toNicknames,
    staleTime: BeneficiaryNicknamesStaleTimeMs,
    enabled: enabled && holderId.length > 0,
  });
};

export default useBeneficiaryNicknames;
