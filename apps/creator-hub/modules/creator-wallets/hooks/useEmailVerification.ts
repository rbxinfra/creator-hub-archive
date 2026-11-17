import { useCallback, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isEmailVerificationConfirmed } from '../types/creatorWalletsApi';
import { getOnboardingRequirements } from '../utils/creatorWalletsApiClient';
import {
  logWalletEmailVerificationResult,
  logWalletEmailVerificationSent,
} from '../utils/walletTelemetry';
import { creatorWalletsKeys, useOnboardingRequirements } from './useCreatorWalletsApi';
import { useOnboardingAttemptTelemetry } from './useOnboardingTelemetry';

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
  const requirementsQuery = useOnboardingRequirements();
  const { refetch } = requirementsQuery;
  const lastClickRef = useRef(0);
  const trackAttempt = useOnboardingAttemptTelemetry();
  const {
    mutateAsync,
    isPending: isMutationPending,
    isError: isMutationError,
    reset: resetMutation,
  } = useMutation({
    mutationFn: () =>
      queryClient.fetchQuery({
        queryKey: creatorWalletsKeys.onboardingRequirements(),
        queryFn: () => getOnboardingRequirements(),
        staleTime: 0,
      }),
  });
  const verify = useCallback(async (): Promise<boolean | null> => {
    const now = Date.now();
    if (now - lastClickRef.current < CLICK_THROTTLE_MS) {
      return null;
    }
    lastClickRef.current = now;
    trackAttempt(logWalletEmailVerificationSent, {});
    try {
      const response = await mutateAsync();
      const isVerified = isEmailVerificationConfirmed(
        response?.requirements?.emailVerificationStatus,
      );
      trackAttempt(logWalletEmailVerificationResult, {
        outcome: isVerified ? 'verified' : 'unverified',
      });
      return isVerified;
    } catch (error) {
      lastClickRef.current = 0;
      trackAttempt(logWalletEmailVerificationResult, { outcome: 'failed' });
      throw error;
    }
  }, [mutateAsync, trackAttempt]);
  const retry = useCallback(() => {
    resetMutation();
    void refetch();
  }, [refetch, resetMutation]);

  return {
    isEmailVerified: isEmailVerificationConfirmed(
      requirementsQuery.data?.requirements?.emailVerificationStatus,
    ),
    isLoading: requirementsQuery.isLoading || isMutationPending,
    isError: requirementsQuery.isError || isMutationError,
    verify,
    retry,
  };
}

export default useEmailVerification;
