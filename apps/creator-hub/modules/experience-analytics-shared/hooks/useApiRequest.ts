'use memo';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { GenericChartState } from '@modules/charts-generic/charts/types/ChartTypes';
import { getResponseFromError } from '@modules/clients/utils';
import { HttpStatusCodes } from '@modules/miscellaneous/common';
import { isAnalyticsAbortError } from '../utils/isAnalyticsAbortError';
import { isRAQIV2LoadingException } from '../utils/RAQIV2InternalException';
import reportAnalyticsRequestError from './reportAnalyticsRequestError';

type TMakeRequest<ResponseType> = () => Promise<ResponseType>;

export type TUseApiRequestOptions = {
  enabled?: boolean;
  /**
   * When true, a new `makeRequest` identity reports loading immediately (including
   * via `refresh()`). `makeRequest` must be referentially stable across renders —
   * a fresh closure every render would pin `isDataLoading` to true because
   * `completedMakeRequest` can never catch up.
   */
  refetchShouldSetLoading?: boolean;
  /** Keep cancellation loading while a scoped caller supplies a replacement request. */
  keepLoadingOnAbort?: boolean;
  /** Forget the denied value even if a later attempt fails for a different reason. */
  clearDataOnForbidden?: boolean;
  invalidateCache?: () => void;
  trackRequestVersion?: boolean;
};

export type TUseApiRequestResponse<ResponseType> = GenericChartState & {
  data: ResponseType | null;
  refresh: () => void;
  requestIdentity?: TMakeRequest<ResponseType>;
  requestVersion?: number;
};

enum RequestAbortedReason {
  NewRequestMade = 'NewRequestMade',
  ComponentUnmounted = 'ComponentUnmounted',
}

const forbiddenStatusCode: number = HttpStatusCodes.FORBIDDEN;

const callRequest = <ResponseType>(
  makeRequest: TMakeRequest<ResponseType>,
): Promise<ResponseType> => {
  try {
    return makeRequest();
  } catch (requestError) {
    return Promise.reject(requestError);
  }
};

// NOTE(shumingxu, 09/29/2023): This pattern is repeated a lot in the current code
// but will try to slowly migrate towards this wrapper.
// Wrapper for making async requests with standard states and update hooks
const useApiRequest = <ResponseType>(
  makeRequest: TMakeRequest<ResponseType>,
  options?: TUseApiRequestOptions,
): TUseApiRequestResponse<ResponseType> => {
  const [isDataLoading, setDataLoading] = useState<boolean>(true);
  const [isResponseFailed, setResponseFailure] = useState<boolean>(false);
  const [isUserForbidden, setUserForbidden] = useState<boolean>(false);
  const [data, setData] = useState<ResponseType | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [completedMakeRequest, setCompletedMakeRequest] = useState<TMakeRequest<ResponseType>>(
    () => makeRequest,
  );
  const abortControllerRef = useRef<AbortController>(new AbortController());
  const hasStartedRequest = useRef(false);
  // NOTE: the attempt counter is a ref rather than state on purpose. A state bump per attempt
  // would re-render, and a caller that rebuilds `makeRequest` each render would then re-fire
  // the request effect and loop. Attempts still land alongside a real state change
  // (loading/data/error), so consumers observe each bump without a dedicated render.
  const requestVersionRef = useRef(0);

  const {
    enabled = true,
    refetchShouldSetLoading = false,
    clearDataOnForbidden = false,
    keepLoadingOnAbort = false,
    invalidateCache,
    trackRequestVersion = false,
  } = options ?? {};
  const makeRequestAndUpdateState = useCallback(() => {
    if (trackRequestVersion && hasStartedRequest.current) {
      requestVersionRef.current += 1;
    } else {
      hasStartedRequest.current = true;
    }

    // abort in-flight request when a new request is made
    abortControllerRef.current.abort(RequestAbortedReason.NewRequestMade);
    const abortControllerForCurrentRequest = new AbortController();
    abortControllerRef.current = abortControllerForCurrentRequest;

    const requestPromise = callRequest(makeRequest);

    const updateStateFromRequest = async () => {
      try {
        const response = await requestPromise;
        if (abortControllerForCurrentRequest.signal.aborted) {
          return;
        }

        setData(response);
        setResponseFailure(false);
        setUserForbidden(false);
        setDataLoading(false);
        setError(null);
        if (refetchShouldSetLoading) {
          setCompletedMakeRequest(() => makeRequest);
        }
      } catch (e) {
        if (abortControllerForCurrentRequest.signal.aborted) {
          // request was aborted, do nothing
          return;
        }

        if (isAnalyticsAbortError(e)) {
          // A transport can cancel independently of this hook's controller (e.g. a route
          // change). Scoped callers can keep loading while they replace makeRequest.
          // Other callers settle because they may never supply a replacement.
          setData(null);
          setResponseFailure(false);
          setUserForbidden(false);
          setError(null);
          setDataLoading(keepLoadingOnAbort);
          if (!keepLoadingOnAbort && refetchShouldSetLoading) {
            setCompletedMakeRequest(() => makeRequest);
          }
          return;
        }

        if (isRAQIV2LoadingException(e)) {
          // not a failure, actually still loading...
          return;
        }

        setResponseFailure(true);
        setDataLoading(false);
        if (refetchShouldSetLoading) {
          setCompletedMakeRequest(() => makeRequest);
        }
        if (e instanceof Error) {
          setError(e);
        }

        // A failure without a response is not a 403, so don't keep an earlier attempt's denial.
        const forbidden = getResponseFromError(e)?.status === forbiddenStatusCode;
        if (forbidden && clearDataOnForbidden) {
          setData(null);
        }
        setUserForbidden(forbidden);
        reportAnalyticsRequestError(e);
      }
    };
    void updateStateFromRequest();
  }, [
    makeRequest,
    refetchShouldSetLoading,
    keepLoadingOnAbort,
    trackRequestVersion,
    clearDataOnForbidden,
  ]);

  useEffect(() => {
    if (enabled) {
      makeRequestAndUpdateState();
    }
  }, [enabled, makeRequestAndUpdateState]);

  useEffect(() => {
    return () => {
      const abortController = abortControllerRef.current;
      if (!abortController.signal.aborted) {
        abortController.abort(RequestAbortedReason.ComponentUnmounted);
      }
    };
  }, []);

  const refresh = useCallback(() => {
    if (!enabled) {
      return;
    }
    if (invalidateCache) {
      invalidateCache();
    }
    if (refetchShouldSetLoading) {
      setDataLoading(true);
    }
    makeRequestAndUpdateState();
  }, [enabled, makeRequestAndUpdateState, invalidateCache, refetchShouldSetLoading]);

  // oxlint-disable-next-line react/refs -- a ref-backed counter avoids rendering and re-firing the request effect for each attempt
  const requestVersion = requestVersionRef.current;

  return {
    isDataLoading:
      enabled && refetchShouldSetLoading && completedMakeRequest !== makeRequest
        ? true
        : isDataLoading,
    isResponseFailed,
    isUserForbidden,
    data,
    refresh,
    error,
    requestIdentity: makeRequest,
    requestVersion,
  };
};

export default useApiRequest;
