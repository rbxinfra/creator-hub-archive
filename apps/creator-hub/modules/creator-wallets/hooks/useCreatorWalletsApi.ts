import { useEffect, useMemo } from 'react';
import {
  experimental_createQueryPersister,
  type PersistedQuery,
} from '@tanstack/query-persist-client-core';
import { GetOnboardingStateResponseFromJSON } from '@rbx/client-creator-wallets-api/v1';
import { useOnboardingState as useOnboardingStateQuery } from '@rbx/creator-wallets/react';
import { useAuthentication } from '@modules/authentication/providers';

export {
  creatorWalletsKeys,
  useAcceptOnboardingTerms,
  useAcknowledgeOnboardingStatus,
  useDeleteOnboardingDraft,
  useInitializeKycEmbedding,
  useInitializeKycRfiEmbedding,
  useInitializeSanctionsScreeningEmbedding,
  useOnboardingRequirements,
  useOptOutTaxRestrictionCase,
  useSanctionsScreening,
  useSelectOnboardingAccountType,
  useStartSanctionsScreening,
  useTaxRestrictionState,
  useWalletBalance,
} from '@rbx/creator-wallets/react';

export const ONBOARDING_STATE_CACHE_MS = 60 * 60 * 1000;
export const ONBOARDING_STATE_STORAGE_PREFIX = 'creator-wallets-onboarding-state';

/** Reading `window.localStorage` throws when the browser blocks site storage; caching is skipped. */
const getLocalStorage = () => {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
};

const getOnboardingStorage = (requireLiveTaxVerdict: boolean) => {
  const storage = getLocalStorage();
  if (!storage || !requireLiveTaxVerdict) {
    return storage;
  }

  // These pages need a live read on reload. Save it for other pages that can use the snapshot.
  return {
    getItem: () => null,
    setItem: (key: string, value: string) => storage.setItem(key, value),
    removeItem: (key: string) => storage.removeItem(key),
  };
};

const isPersistedQuery = (value: unknown): value is PersistedQuery =>
  typeof value === 'object' &&
  value !== null &&
  'state' in value &&
  typeof value.state === 'object' &&
  value.state !== null;

/**
 * JSON storage turns the response's `Date` fields into strings, so parse them back like a fetch.
 * A malformed entry throws, which makes the persister remove it and fetch instead.
 */
const deserializeOnboardingState = (value: string): PersistedQuery => {
  const persisted: unknown = JSON.parse(value);
  if (!isPersistedQuery(persisted) || persisted.state.dataUpdatedAt > Date.now()) {
    throw new Error('Malformed stored onboarding state');
  }
  return {
    ...persisted,
    state: {
      ...persisted.state,
      data:
        persisted.state.data === undefined
          ? undefined
          : GetOnboardingStateResponseFromJSON(persisted.state.data),
    },
  };
};

/** Removes other accounts' stored onboarding states, since sign-out happens outside Creator Hub. */
const removeOtherUsersOnboardingStates = (userPrefix: string) => {
  const storage = getLocalStorage();
  if (!storage) {
    return;
  }
  Object.keys(storage)
    .filter(
      (key) =>
        key.startsWith(`${ONBOARDING_STATE_STORAGE_PREFIX}:`) && !key.startsWith(`${userPrefix}-`),
    )
    .forEach((key) => storage.removeItem(key));
};

type OnboardingStateParams = Parameters<typeof useOnboardingStateQuery>;

/**
 * Onboarding state cached for an hour, in memory and per user in localStorage, so reloads reuse it.
 * Pass `staleTime: 0` where the current status must be fetched on mount. Waits for the signed-in
 * user, since callers outside `Authenticated` would otherwise fetch without the persister.
 */
export const useOnboardingState = (
  target?: OnboardingStateParams[0],
  options?: OnboardingStateParams[1] & { requireLiveTaxVerdict?: boolean },
) => {
  const { requireLiveTaxVerdict = false, ...queryOptions } = options ?? {};
  const { user } = useAuthentication();
  const userPrefix = user ? `${ONBOARDING_STATE_STORAGE_PREFIX}:${user.id}` : undefined;
  const persister = useMemo(
    () =>
      userPrefix
        ? experimental_createQueryPersister({
            storage: getOnboardingStorage(requireLiveTaxVerdict),
            maxAge: ONBOARDING_STATE_CACHE_MS,
            prefix: userPrefix,
            buster: 'omit-tax-verdict',
            serialize: (query) =>
              JSON.stringify(query, (key, value: unknown) =>
                key === 'showInvalidTaxInfo' ? undefined : value,
              ),
            deserialize: deserializeOnboardingState,
          }).persisterFn
        : undefined,
    [requireLiveTaxVerdict, userPrefix],
  );

  useEffect(() => {
    if (userPrefix) {
      removeOtherUsersOnboardingStates(userPrefix);
    }
  }, [userPrefix]);

  return useOnboardingStateQuery(target, {
    staleTime: requireLiveTaxVerdict ? 0 : ONBOARDING_STATE_CACHE_MS,
    ...(requireLiveTaxVerdict && { refetchOnWindowFocus: true }),
    persister,
    ...queryOptions,
    enabled: user ? (queryOptions.enabled ?? true) : false,
  });
};

/** A restored personal wallet snapshot omits the tax verdict until the live read settles. */
export const isAwaitingPersonalTaxVerdict = (query: ReturnType<typeof useOnboardingState>) =>
  query.data !== undefined &&
  query.data.showInvalidTaxInfo === undefined &&
  !query.isError &&
  !query.isPaused;
