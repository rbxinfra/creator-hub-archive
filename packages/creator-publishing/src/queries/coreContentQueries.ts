import { queryOptions, type QueryClient } from '@tanstack/react-query';
import createFetchClient from '@rbx/client-core-content-api';
import {
  CreatorEligibilityEnum,
  type GetUniverseAgeEstimationStatusResponse,
} from '@rbx/client-core-content-api/v1';
import createLazyFetchClient from '../clients/createLazyFetchClient';
import createQueryError from './utils/createQueryError';
import { getBEDEV2ServiceBasePath } from './utils/getBasePaths';

const getCoreContentClient = createLazyFetchClient(createFetchClient, {
  baseUrl: getBEDEV2ServiceBasePath('core-content'),
  credentials: 'include',
  enableMrRouter: true,
});

export const getUniverseAudienceReachQueryKey = (universeId: number) =>
  ['coreContent', 'audienceReach', universeId] as const;

const fetchUniverseAudienceReach = async (universeId: number) => {
  const { data, error, response } = await getCoreContentClient().GET(
    '/v2/universe/{universeId}/audience-reach',
    {
      params: { path: { universeId } },
    },
  );
  if (error || !data) {
    throw createQueryError('Failed to fetch universe audience reach.', error, response);
  }
  return data;
};

/** Audience reach as returned by the API, with dates as ISO strings. */
export type TUniverseAudienceReach = NonNullable<
  Awaited<ReturnType<typeof fetchUniverseAudienceReach>>
>;

export const getUniverseAudienceReachQueryOptions = (universeId: number) => {
  return queryOptions({
    queryKey: getUniverseAudienceReachQueryKey(universeId),
    queryFn: async () => fetchUniverseAudienceReach(universeId),
  });
};

export const getUniversePublishEligibilityQueryKey = (universeId: number) =>
  ['coreContent', 'publishEligibility', universeId] as const;

export const fetchUniversePublishEligibility = async (universeId: number) => {
  const { data, error, response } = await getCoreContentClient().POST(
    '/v1/universe-eligibility/batch',
    {
      body: { universeIds: [universeId] },
    },
  );
  if (error || !data) {
    throw createQueryError('Failed to fetch universe publish eligibility.', error, response);
  }
  return data.universeEligibilities[String(universeId)] ?? null;
};

export const getUniversePublishEligibilityQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getUniversePublishEligibilityQueryKey(universeId),
    queryFn: () => fetchUniversePublishEligibility(universeId),
  });

const RATED_REACH_POLL_ATTEMPTS = 5;
const RATED_REACH_POLL_INTERVAL_MS = 1000;

/**
 * Ratings are assigned asynchronously, so audience reach can still report an experience as unrated
 * just after its questionnaire is submitted. Shows the submitted rating in the cached reach right
 * away and returns the reach from before the submission; pass it to `pollAudienceReachUntilRated`
 * to replace the cache with the service's reach.
 */
export const markAudienceReachRated = async (queryClient: QueryClient, universeId: number) => {
  const queryKey = getUniverseAudienceReachQueryKey(universeId);
  // An in-flight fetch may resolve with the pre-submission reach and overwrite the update.
  await queryClient.cancelQueries({ queryKey, exact: true });
  const previousReach = queryClient.getQueryData<TUniverseAudienceReach | null>(queryKey) ?? null;
  queryClient.setQueryData<TUniverseAudienceReach | null>(
    queryKey,
    (reach) =>
      reach && { ...reach, contentMaturity: { ...reach.contentMaturity, isUnrated: false } },
  );
  return previousReach;
};

/**
 * Refetches audience reach until it reflects a submitted rating, then caches it. A first rating
 * shows once reach is rated; a re-rating, once its content maturity differs from `previousReach`.
 */
export const pollAudienceReachUntilRated = async (
  queryClient: QueryClient,
  universeId: number,
  previousReach: TUniverseAudienceReach | null,
) => {
  const wasRated = previousReach?.contentMaturity.isUnrated === false;
  const previousMaturity = JSON.stringify(previousReach?.contentMaturity);
  // A submission always yields a rating, so an unrated reach never reflects it. `previousReach`
  // can be a locally marked reach whose submission the service hasn't rated yet.
  const reflectsSubmission = (reach: TUniverseAudienceReach) =>
    !reach.contentMaturity.isUnrated &&
    (!wasRated || JSON.stringify(reach.contentMaturity) !== previousMaturity);

  let latestReach: TUniverseAudienceReach | null = null;
  for (let attempt = 0; attempt < RATED_REACH_POLL_ATTEMPTS; attempt += 1) {
    if (attempt > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, RATED_REACH_POLL_INTERVAL_MS);
      });
    }
    let reach: TUniverseAudienceReach | null;
    try {
      reach = await fetchUniverseAudienceReach(universeId);
    } catch {
      // Keep the submitted rating; the next mount refetches reach.
      return;
    }
    if (reach === null) {
      return;
    }
    if (reflectsSubmission(reach)) {
      queryClient.setQueryData(getUniverseAudienceReachQueryKey(universeId), reach);
      return;
    }
    if (!reach.contentMaturity.isUnrated) {
      latestReach = reach;
    }
  }
  // A re-rating can keep its maturity, so the service's reach is current. A first rating that is
  // still unrated keeps the submitted rating until the next refetch.
  if (wasRated && latestReach !== null) {
    queryClient.setQueryData(getUniverseAudienceReachQueryKey(universeId), latestReach);
  }
};

export type TUniverseAgeEstimationStatus = GetUniverseAgeEstimationStatusResponse;

export const getUniverseAgeEstimationStatusQueryKey = (universeId: number) =>
  ['coreContent', 'ageEstimationStatus', universeId] as const;

export const isAgeEstimationVerified = (data: TUniverseAgeEstimationStatus | undefined): boolean =>
  data?.isAgeEstimationVerified === true;

export const fetchUniverseAgeEstimationStatus = async (
  universeId: number,
): Promise<TUniverseAgeEstimationStatus> => {
  const { data, error, response } = await getCoreContentClient().GET(
    '/v2/universe/{universeId}/age-estimation-status',
    {
      params: { path: { universeId } },
    },
  );
  if (error || !data) {
    throw createQueryError('Failed to fetch universe age estimation status.', error, response);
  }
  return data;
};

export const getUniverseAgeEstimationStatusQueryOptions = (universeId: number) =>
  queryOptions({
    queryKey: getUniverseAgeEstimationStatusQueryKey(universeId),
    queryFn: () => fetchUniverseAgeEstimationStatus(universeId),
  });

export const getCreatorPublishPermissionsQueryKey = (userId: number) =>
  ['coreContent', 'publishPermissions', userId] as const;

type TIdVerificationPermissions = {
  requirements: readonly { id: string; isCompleted: boolean }[];
};

/**
 * ID verification is fulfilled when the IdVerified requirement is completed, or when core-content
 * omits it. Under-18 creators are not asked for ID verification, so the requirement is absent.
 */
export const isIdVerificationFulfilled = (
  data: TIdVerificationPermissions | undefined,
): boolean => {
  if (data === undefined) {
    return false;
  }
  const idVerification = data.requirements.find(
    (requirement) => requirement.id === CreatorEligibilityEnum.IdVerified,
  );
  return idVerification === undefined || idVerification.isCompleted;
};

export const fetchCreatorPublishPermissions = async (userId: number) => {
  const { data, error, response } = await getCoreContentClient().GET(
    '/v2/user/{userId}/publish-permissions',
    {
      params: { path: { userId } },
    },
  );
  if (error || !data) {
    throw createQueryError('Failed to fetch creator publish permissions.', error, response);
  }
  return data;
};

export const getCreatorPublishPermissionsQueryOptions = (userId: number) =>
  queryOptions({
    queryKey: getCreatorPublishPermissionsQueryKey(userId),
    queryFn: () => fetchCreatorPublishPermissions(userId),
  });

/**
 * Refetches what a creator's ID or facial age verification changes: the age estimation status the
 * publishing flow gates on, and the audience reach that follows the creator's tier.
 */
export const refreshVerificationStatus = async (queryClient: QueryClient, universeId: number) => {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: getUniverseAgeEstimationStatusQueryKey(universeId),
    }),
    queryClient.invalidateQueries({ queryKey: getUniverseAudienceReachQueryKey(universeId) }),
  ]);
};
