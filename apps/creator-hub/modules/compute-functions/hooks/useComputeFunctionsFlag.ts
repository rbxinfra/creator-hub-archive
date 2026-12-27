import { useFlag } from '@rbx/flags';
import { enableComputeFunctions } from '@generated/flags/creatorCompute';

/** Universe-scoped gate for the Compute Functions pages and navigation entries. */
const useComputeFunctionsFlag = (universeId: number | undefined) => {
  const { ready, value } = useFlag(enableComputeFunctions, { universeId: universeId ?? 0 });
  return { ready: ready && universeId != null, isEnabled: value ?? false };
};

export default useComputeFunctionsFlag;
