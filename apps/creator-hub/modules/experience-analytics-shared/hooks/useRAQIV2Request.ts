'use memo';

import { useFlag } from '@rbx/flags';
import { isRaqiv2RequestQueryEnabled } from '@generated/flags/creatorAnalytics';
import type { ClientCacheStatus } from '../context/AnalyticsQueryGatewayProvider';
import { useAnalyticsRequestEligibility } from '../context/AnalyticsRequestEligibilityContext';
import type { RAQIV2UIQueryRequest } from '../types/RAQIV2UIQueryRequest';
import type { RAQIV2QueryResponses } from '../utils/combineRAQIV2QueryResponses';
import type { MakeRAQIV2RequestOptions } from '../utils/makeRAQIV2Request';
import useRAQIV2RequestLegacy from './useRAQIV2RequestLegacy';
import useRAQIV2RequestQuery from './useRAQIV2RequestQuery';

export type RAQIV2RequestPath = 'query' | 'legacy';

/** Public request contract, independent of the implementation selected by the flag. */
export type RAQIV2RequestResult = {
  data: RAQIV2QueryResponses | null;
  isDataLoading: boolean;
  isResponseFailed: boolean;
  isUserForbidden: boolean;
  error?: Error | null;
  refresh: () => void;
  getClientCacheStatus: () => ClientCacheStatus | undefined;
  /** Cache-status source; absent until initial flag evaluation selects a path. */
  requestPath?: RAQIV2RequestPath;
  /** Identity and version distinguish replacement requests from same-key refetches. */
  requestIdentity?: object | string;
  requestVersion?: number;
  resolvedOptions?: MakeRAQIV2RequestOptions;
};

// NOTE(shumingxu, 02/22/2024): This is the ideal entry point for RAQI V2 requests as this handles
// processing utils and cache handling for consumers.
const useRAQIV2Request = (
  request: RAQIV2UIQueryRequest,
  makeRAQIV2RequestOptions?: MakeRAQIV2RequestOptions,
  ignoreCache = false,
  shouldFetch = true,
): RAQIV2RequestResult => {
  // Wait for initial flag evaluation before fetching so a late result cannot switch paths and
  // duplicate a request that has already started.
  const { ready: isFlagReady, value: isQueryEnabled } = useFlag(isRaqiv2RequestQueryEnabled);
  const { isEligible } = useAnalyticsRequestEligibility();
  const shouldUseQueryPath = isFlagReady && isQueryEnabled;
  const shouldUseLegacyPath = isFlagReady && !shouldUseQueryPath;

  // Call both hooks in a fixed order; once the flag is ready, enable only the selected path.
  const legacyResult = useRAQIV2RequestLegacy(
    request,
    makeRAQIV2RequestOptions,
    ignoreCache,
    isEligible && shouldFetch && shouldUseLegacyPath,
  );
  const queryResult = useRAQIV2RequestQuery(
    request,
    makeRAQIV2RequestOptions,
    ignoreCache,
    isEligible && shouldFetch && shouldUseQueryPath,
  );

  if (!isFlagReady) {
    // No request is active yet, so don't expose the disabled legacy hook's identity to telemetry.
    return {
      ...legacyResult,
      requestIdentity: undefined,
      requestVersion: undefined,
      requestPath: undefined,
    };
  }

  return shouldUseQueryPath ? queryResult : legacyResult;
};

export default useRAQIV2Request;
