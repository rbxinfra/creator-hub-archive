import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isEmailVerificationConfirmed } from '../types/creatorWalletsApi';
import { getOnboardingState } from '../utils/creatorWalletsApiClient';
import { creatorWalletsKeys, useOnboardingState } from './useCreatorWalletsApi';

const CLICK_THROTTLE_MS = 10_000;

export interface UseEmailVerificationResult {
  isEmailVerified: boolean;
  isLoading: boolean;
  isError: boolean;
  verify: () => Promise<boolean | null>;
  retry: () => void;
}

export function useEmailVerification(): UseEmailVerificationResult {
  const queryClient = useQueryClient();
  const stateQuery = useOnboardingState();
  const { refetch } = stateQuery;
  const lastClickRef = useRef(0);
  const {
    mutateAsync,
    isPending: isMutationPending,
    isError: isMutationError,
    reset: resetMutation,
  } = useMutation({
    mutationFn: () =>
      queryClient.fetchQuery({
        queryKey: creatorWalletsKeys.onboardingState(),
        queryFn: () => getOnboardingState(),
        staleTime: 0,
      }),
  });
  const verify = useCallback(async (): Promise<boolean | null> => {
    const now = Date.now();
    if (now - lastClickRef.current < CLICK_THROTTLE_MS) {
      return null;
    }
    lastClickRef.current = now;
    try {
      const state = await mutateAsync();
      return isEmailVerificationConfirmed(state?.eligibility?.eligible?.emailVerificationStatus);
    } catch (error) {
      lastClickRef.current = 0;
      throw error;
    }
  }, [mutateAsync]);
  const retry = useCallback(() => {
    resetMutation();
    void refetch();
  }, [refetch, resetMutation]);

  return {
    isEmailVerified: isEmailVerificationConfirmed(
      stateQuery.data?.eligibility?.eligible?.emailVerificationStatus,
    ),
    isLoading: stateQuery.isLoading || isMutationPending,
    isError: stateQuery.isError || isMutationError,
    verify,
    retry,
  };
}

export default useEmailVerification;
