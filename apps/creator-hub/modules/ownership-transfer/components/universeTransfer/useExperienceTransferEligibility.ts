import { useMemo } from 'react';
import { ResourceType } from '@rbx/client-ownership-transfer-api/v1';
import { useTransferResourceEligibility } from '@modules/react-query/ownershipTransfer/ownershipTransferQueries';
import { ownershipTransferEligibilityContent } from '../../constants/contentConstants';

type TUniverseEligibilityCheckKey = keyof (typeof ownershipTransferEligibilityContent)['Universe'];

export type TExperienceEligibilityCheck = {
  key: TUniverseEligibilityCheckKey;
  isPassing: boolean;
};

const isSupportedCheck = (key: string): key is TUniverseEligibilityCheckKey =>
  Object.hasOwn(ownershipTransferEligibilityContent.Universe, key);

/** A failed eligibility request doesn't block the transfer; the create call still enforces it. */
const useExperienceTransferEligibility = (universeId: number | undefined, enabled: boolean) => {
  const { data, isLoading } = useTransferResourceEligibility(ResourceType.Universe, universeId, {
    refetchOnWindowFocus: true,
  });

  const checks = useMemo(
    (): TExperienceEligibilityCheck[] =>
      Object.entries<boolean>(data ?? {}).flatMap(([key, isPassing]) =>
        isSupportedCheck(key) ? [{ key, isPassing }] : [],
      ),
    [data],
  );

  return {
    checks,
    isLoading: enabled && isLoading,
    isIneligible: checks.some((check) => !check.isPassing),
  };
};

export default useExperienceTransferEligibility;
