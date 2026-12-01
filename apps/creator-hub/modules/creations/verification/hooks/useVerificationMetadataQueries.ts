import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import { StatusCodes } from '@rbx/core';
import ageVerificationClient from '@modules/clients/ageVerification';
import premiumfeaturesClient from '@modules/clients/premiumfeatures';
import subscriptionsClient, { ProductType } from '@modules/clients/subscriptions';
import usersClient from '@modules/clients/users';
import { getResponseFromError } from '@modules/clients/utils';

export const VERIFICATION_METADATA_STALE_TIME_MS = 5 * 60 * 1000;

export const getVerifiedAgeQueryKey = (userId: number | undefined) =>
  ['creations', 'verifiedAge', userId] as const;

export const getAgeBracketQueryKey = (userId: number | undefined) =>
  ['creations', 'ageBracket', userId] as const;

export const getUserSubscriptionQueryKey = (userId: number | undefined) =>
  ['creations', 'userSubscription', userId] as const;

export const getBlackbirdSubscriptionQueryKey = (userId: number | undefined) =>
  ['creations', 'blackbirdSubscription', userId] as const;

export const verifiedAgeQueryOptions = (userId: number | undefined) =>
  queryOptions({
    queryKey: getVerifiedAgeQueryKey(userId),
    queryFn: () => ageVerificationClient.isUserAgeVerified(),
    enabled: userId != null,
    staleTime: VERIFICATION_METADATA_STALE_TIME_MS,
  });

export const ageBracketQueryOptions = (userId: number | undefined) =>
  queryOptions({
    queryKey: getAgeBracketQueryKey(userId),
    queryFn: () => usersClient.getAgeBracket(),
    enabled: userId != null,
    staleTime: VERIFICATION_METADATA_STALE_TIME_MS,
  });

export const userSubscriptionQueryOptions = (userId: number | undefined) =>
  queryOptions({
    queryKey: getUserSubscriptionQueryKey(userId),
    queryFn:
      userId != null
        ? async () => {
            try {
              return await premiumfeaturesClient.getUserSubscription(userId);
            } catch (error) {
              // premiumfeatures returns 404 for users without Premium. Cache that as no subscription;
              // an errored query refetches on every mount and would ignore the stale time.
              if (getResponseFromError(error)?.status === StatusCodes.NOT_FOUND) {
                return null;
              }
              throw error;
            }
          }
        : skipToken,
    staleTime: VERIFICATION_METADATA_STALE_TIME_MS,
  });

export const blackbirdSubscriptionQueryOptions = (userId: number | undefined) =>
  queryOptions({
    queryKey: getBlackbirdSubscriptionQueryKey(userId),
    queryFn: async () => {
      const response = await subscriptionsClient.listSubscriptions({
        productType: ProductType.Blackbird,
        expirationTimestampMsStart: Date.now(),
        resultsPerPage: 1,
      });
      return response?.subscriptions?.[0] ?? null;
    },
    enabled: userId != null,
    staleTime: VERIFICATION_METADATA_STALE_TIME_MS,
  });

export const useVerifiedAgeQuery = (userId: number | undefined) =>
  useQuery(verifiedAgeQueryOptions(userId));

export const useAgeBracketQuery = (userId: number | undefined) =>
  useQuery(ageBracketQueryOptions(userId));

export const useUserSubscriptionQuery = (userId: number | undefined) =>
  useQuery(userSubscriptionQueryOptions(userId));

export const useBlackbirdSubscriptionQuery = (userId: number | undefined) =>
  useQuery(blackbirdSubscriptionQueryOptions(userId));
