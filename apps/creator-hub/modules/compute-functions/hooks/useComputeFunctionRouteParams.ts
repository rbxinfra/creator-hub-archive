import { useRouter } from 'next/router';
import { readQueryValue } from '@modules/miscellaneous/utils/queryToString';

const parsePositiveInteger = (value: string | undefined): number | undefined => {
  const parsed = Number(value);
  return value && Number.isInteger(parsed) && parsed > 0 ? parsed : undefined;
};

/** `[assetId]` and `[jobId]` route params of the invocation pages. */
const useComputeFunctionRouteParams = () => {
  const { query, isReady } = useRouter();
  const jobId = readQueryValue(query.jobId);
  return {
    isReady,
    assetId: parsePositiveInteger(readQueryValue(query.assetId)),
    jobId: jobId === '' ? undefined : jobId,
  };
};

export default useComputeFunctionRouteParams;
